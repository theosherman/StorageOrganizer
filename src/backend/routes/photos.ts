import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { AwsClient } from 'aws4fetch'
import { v7 as uuidv7 } from 'uuid'
import type { Bindings, Variables } from '@shared/types'
import { photoSchemas } from '../validators/schemas'

export const photosRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// POST /presigned-url - Generate presigned URL for upload
photosRouter.post('/presigned-url', zValidator('json', photoSchemas.presignedUrl), async (c) => {
  const db = c.get('db')!
  const { itemId, mimeType } = c.req.valid('json')

  // Verify item exists and belongs to user
  const item = await db.getItem(itemId)
  if (!item) return c.json({ error: 'Item not found' }, 404)

  // Generate unique R2 key with user folder isolation
  const ext = mimeType.split('/')[1]
  const r2Key = `photos/${db.userId}/${uuidv7()}.${ext}`

  // Create AWS client for signing
  const aws = new AwsClient({
    accessKeyId: c.env.R2_ACCESS_KEY_ID,
    secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
    service: 's3',
    region: 'auto'
  })

  // Generate presigned URL (5 min expiry)
  const bucketUrl = `https://${c.env.R2_BUCKET_NAME}.${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${r2Key}`
  const signedRequest = await aws.sign(bucketUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    aws: { signQuery: true }
  })

  // Get next order number for this item
  const images = await db.getItemImages(itemId)
  const nextOrder = images.length

  // Save image metadata to D1
  await db.addItemImage(itemId, r2Key, nextOrder)

  return c.json({ uploadUrl: signedRequest.url, r2Key })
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
