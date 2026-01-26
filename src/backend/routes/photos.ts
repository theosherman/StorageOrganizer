import { Hono } from 'hono'
import { v7 as uuidv7 } from 'uuid'
import type { Bindings, Variables } from '@shared/types'

export const photosRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// POST /upload/:itemId - Direct upload to R2 via worker
photosRouter.post('/upload/:itemId', async (c) => {
  const db = c.get('db')!
  const itemId = c.req.param('itemId')

  // Verify item exists and belongs to user
  const item = await db.getItem(itemId)
  if (!item) return c.json({ error: 'Item not found' }, 404)

  // Get the uploaded file
  const contentType = c.req.header('Content-Type') || 'image/jpeg'
  const body = await c.req.arrayBuffer()

  if (!body || body.byteLength === 0) {
    return c.json({ error: 'No file uploaded' }, 400)
  }

  // Generate unique R2 key with user folder isolation
  const ext = contentType.split('/')[1] || 'jpeg'
  const r2Key = `photos/${db.userId}/${uuidv7()}.${ext}`

  // Upload to R2
  await c.env.R2_IMAGES.put(r2Key, body, {
    httpMetadata: { contentType }
  })

  // Get next order number for this item
  const images = await db.getItemImages(itemId)
  const nextOrder = images.length

  // Save image metadata to D1
  await db.addItemImage(itemId, r2Key, nextOrder)

  return c.json({ r2Key })
})

// GET /url/* - Get public URL for displaying image (via R2 binding)
photosRouter.get('/url/*', async (c) => {
  const r2Key = c.req.path.replace('/api/photos/url/', '')
  const object = await c.env.R2_IMAGES.get(r2Key)
  if (!object) return c.json({ error: 'Image not found' }, 404)

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('Cache-Control', 'public, max-age=31536000')

  return new Response(object.body, { headers })
})
