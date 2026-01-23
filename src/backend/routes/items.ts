import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import type { Bindings, Variables } from '@shared/types'
import { itemSchemas } from '../validators/schemas'

export const itemsRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// GET / - all items (optional containerId query param filter)
itemsRouter.get('/', async (c) => {
  const db = c.get('db')!
  const containerId = c.req.query('containerId')

  if (containerId) {
    const items = await db.getItemsByContainer(containerId)
    return c.json(items)
  }

  const items = await db.getItems()
  return c.json(items)
})

// POST / - create item
itemsRouter.post('/', zValidator('json', itemSchemas.create), async (c) => {
  const db = c.get('db')!
  const data = c.req.valid('json')
  const item = await db.createItem(data)
  return c.json(item, 201)
})

// GET /:id - single item (includes images)
itemsRouter.get('/:id', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const item = await db.getItem(id)
  if (!item) {
    return c.json({ error: 'Item not found' }, 404)
  }

  // Get item images
  const images = await db.getItemImages(id)
  return c.json({ ...item, images })
})

// PATCH /:id - update item
itemsRouter.patch('/:id', zValidator('json', itemSchemas.update), async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const data = c.req.valid('json')
  const item = await db.updateItem(id, data)
  if (!item) {
    return c.json({ error: 'Item not found' }, 404)
  }
  return c.json(item)
})

// DELETE /:id - delete item
itemsRouter.delete('/:id', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const item = await db.deleteItem(id)
  if (!item) {
    return c.json({ error: 'Item not found' }, 404)
  }
  return c.json({ success: true })
})
