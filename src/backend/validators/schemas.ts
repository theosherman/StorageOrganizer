import { z } from 'zod'

// Helper: allow string, null, or undefined - coerce empty/null to undefined
const optionalString = (maxLen: number) => z.preprocess(
  (val) => (val === '' || val === null ? undefined : val),
  z.string().max(maxLen).optional()
)

// Location schemas
export const locationSchemas = {
  create: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less'),
    description: optionalString(500)
  }),
  update: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less').optional(),
    description: optionalString(500)
  })
}

// Container schemas
export const containerSchemas = {
  create: z.object({
    locationId: z.string().uuid('Invalid location ID'),
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less'),
    description: optionalString(500),
    colorLabel: optionalString(20)
  }),
  update: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less').optional(),
    description: optionalString(500),
    colorLabel: optionalString(20)
  })
}

// Item schemas
export const itemSchemas = {
  create: z.object({
    containerId: z.string().uuid('Invalid container ID'),
    title: z.string().min(1, 'Title is required').max(200, 'Title must be 200 characters or less'),
    description: optionalString(2000),
    tags: z.array(z.string().max(50, 'Each tag must be 50 characters or less')).max(20, 'Maximum 20 tags allowed').optional()
  }),
  update: z.object({
    title: z.string().min(1, 'Title is required').max(200, 'Title must be 200 characters or less').optional(),
    description: optionalString(2000),
    tags: z.array(z.string().max(50, 'Each tag must be 50 characters or less')).max(20, 'Maximum 20 tags allowed').optional()
  })
}

// Search schemas
export const searchQuerySchema = z.object({
  q: z.string().min(1).optional(),
  locationId: z.string().uuid().optional(),
  containerId: z.string().uuid().optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional().transform(val => {
    if (!val) return undefined
    return Array.isArray(val) ? val : [val]
  })
})

