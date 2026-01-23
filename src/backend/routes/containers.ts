import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import type { Bindings, Variables } from '@shared/types'
import { containerSchemas } from '../validators/schemas'

export const containersRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// GET / - all containers (optional locationId query param filter)
containersRouter.get('/', async (c) => {
  const db = c.get('db')!
  const locationId = c.req.query('locationId')

  if (locationId) {
    const containers = await db.getContainersByLocation(locationId)
    return c.json(containers)
  }

  const containers = await db.getContainers()
  return c.json(containers)
})

// POST / - create container
containersRouter.post('/', zValidator('json', containerSchemas.create), async (c) => {
  const db = c.get('db')!
  const data = c.req.valid('json')
  const container = await db.createContainer(data)
  return c.json(container, 201)
})

// GET /:id - single container
containersRouter.get('/:id', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const container = await db.getContainer(id)
  if (!container) {
    return c.json({ error: 'Container not found' }, 404)
  }
  return c.json(container)
})

// GET /:id/items - items in container
containersRouter.get('/:id/items', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const items = await db.getItemsByContainer(id)
  return c.json(items)
})

// GET /:id/stats - item count for delete confirmation
containersRouter.get('/:id/stats', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const itemCount = await db.getContainerStats(id)
  return c.json({ itemCount })
})

// PATCH /:id - update container
containersRouter.patch('/:id', zValidator('json', containerSchemas.update), async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const data = c.req.valid('json')
  const container = await db.updateContainer(id, data)
  if (!container) {
    return c.json({ error: 'Container not found' }, 404)
  }
  return c.json(container)
})

// DELETE /:id - delete container
containersRouter.delete('/:id', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const container = await db.deleteContainer(id)
  if (!container) {
    return c.json({ error: 'Container not found' }, 404)
  }
  return c.json({ success: true })
})
