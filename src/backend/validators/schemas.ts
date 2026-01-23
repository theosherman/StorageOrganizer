import { z } from 'zod'

// Location schemas
export const locationSchemas = {
  create: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less'),
    description: z.string().max(500, 'Description must be 500 characters or less').optional()
  }),
  update: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less').optional(),
    description: z.string().max(500, 'Description must be 500 characters or less').optional()
  })
}

// Container schemas
export const containerSchemas = {
  create: z.object({
    locationId: z.string().uuid('Invalid location ID'),
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less'),
    description: z.string().max(500, 'Description must be 500 characters or less').optional(),
    colorLabel: z.string().max(20, 'Color label must be 20 characters or less').optional()
  }),
  update: z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less').optional(),
    description: z.string().max(500, 'Description must be 500 characters or less').optional(),
    colorLabel: z.string().max(20, 'Color label must be 20 characters or less').optional()
  })
}

// Item schemas
export const itemSchemas = {
  create: z.object({
    containerId: z.string().uuid('Invalid container ID'),
    title: z.string().min(1, 'Title is required').max(200, 'Title must be 200 characters or less'),
    description: z.string().max(2000, 'Description must be 2000 characters or less').optional(),
    tags: z.array(z.string().max(50, 'Each tag must be 50 characters or less')).max(20, 'Maximum 20 tags allowed').optional()
  }),
  update: z.object({
    title: z.string().min(1, 'Title is required').max(200, 'Title must be 200 characters or less').optional(),
    description: z.string().max(2000, 'Description must be 2000 characters or less').optional(),
    tags: z.array(z.string().max(50, 'Each tag must be 50 characters or less')).max(20, 'Maximum 20 tags allowed').optional()
  })
}
