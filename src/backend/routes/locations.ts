import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import type { Bindings, Variables } from '@shared/types'
import { locationSchemas } from '../validators/schemas'

export const locationsRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// GET / - list all locations
locationsRouter.get('/', async (c) => {
  const db = c.get('db')!
  const locations = await db.getLocations()
  return c.json(locations)
})

// POST / - create location
locationsRouter.post('/', zValidator('json', locationSchemas.create), async (c) => {
  const db = c.get('db')!
  const data = c.req.valid('json')
  const location = await db.createLocation(data)
  return c.json(location, 201)
})

// GET /:id - single location
locationsRouter.get('/:id', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const location = await db.getLocation(id)
  if (!location) {
    return c.json({ error: 'Location not found' }, 404)
  }
  return c.json(location)
})

// GET /:id/containers - containers in location
locationsRouter.get('/:id/containers', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const containers = await db.getContainersByLocation(id)
  return c.json(containers)
})

// GET /:id/stats - count for delete confirmation
locationsRouter.get('/:id/stats', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const containerCount = await db.getLocationStats(id)
  return c.json({ containerCount })
})

// PATCH /:id - update location
locationsRouter.patch('/:id', zValidator('json', locationSchemas.update), async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const data = c.req.valid('json')
  const location = await db.updateLocation(id, data)
  if (!location) {
    return c.json({ error: 'Location not found' }, 404)
  }
  return c.json(location)
})

// DELETE /:id - delete location
locationsRouter.delete('/:id', async (c) => {
  const db = c.get('db')!
  const id = c.req.param('id')
  const location = await db.deleteLocation(id)
  if (!location) {
    return c.json({ error: 'Location not found' }, 404)
  }
  return c.json({ success: true })
})
