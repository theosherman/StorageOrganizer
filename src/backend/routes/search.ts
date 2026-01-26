import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import type { Variables } from '../index'
import { searchQuerySchema } from '../validators/schemas'

const search = new Hono<{ Variables: Variables }>()

search.get('/', zValidator('query', searchQuerySchema), async (c) => {
  const tenantDb = c.get('tenantDb')
  const { q, locationId, containerId, tags } = c.req.valid('query')

  // Require at least one filter to prevent listing all items
  if (!q && !locationId && !containerId && !tags?.length) {
    return c.json({ error: 'At least one search parameter required' }, 400)
  }

  const results = await tenantDb.searchAll({ query: q, locationId, containerId, tags })
  return c.json(results)
})

export { search }
