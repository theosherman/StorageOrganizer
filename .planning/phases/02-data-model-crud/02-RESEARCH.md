# Phase 2: Data Model & CRUD - Research

**Researched:** 2026-01-22
**Domain:** Hierarchical data modeling with Drizzle ORM on Cloudflare D1, REST API CRUD operations with Hono, file uploads to R2
**Confidence:** HIGH

## Summary

Phase 2 implements a three-level hierarchy (locations → containers → items) with full CRUD operations, multi-tenant isolation, and file uploads. The standard approach uses Drizzle ORM's foreign key constraints with CASCADE delete for automatic cleanup, Hono's zod-validator middleware for type-safe request validation, and R2's put/delete API for image storage.

The critical architectural decision is CASCADE vs RESTRICT for foreign key deletes. CASCADE automatically removes child records (deleting a location removes all containers and items), simplifying cleanup but risking accidental data loss. RESTRICT prevents deletion until children are manually removed, safer but requiring explicit multi-step deletion logic. The recommendation is CASCADE with confirmation dialogs on the frontend.

D1's foreign key behavior differs from standard SQLite: constraints are always enforced (equivalent to PRAGMA foreign_keys = ON), and cannot be disabled. Use PRAGMA defer_foreign_keys = ON during migrations to temporarily defer constraint validation within transactions.

**Primary recommendation:** Use CASCADE delete for automatic hierarchy cleanup, implement confirmation dialogs with itemized warnings (e.g., "This will delete 3 containers and 12 items"), validate tenant isolation in every query through TenantDB, and use zod-validator for all request validation.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Drizzle ORM | 0.45.x | Database schema and queries | Type-safe schema, migrations, foreign keys, D1 support |
| Hono | 4.x | REST API framework | Minimal overhead, excellent middleware, type-safe context |
| @hono/zod-validator | Latest | Request validation | Type-safe validation, early request rejection, error handling |
| Zod | Latest | Schema validation | TypeScript-first, runtime type checking, error messages |
| Vuetify 3 | 3.x | UI components | File input, color picker, dialogs, forms built-in |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| ofetch | Latest | Frontend HTTP client | API calls with error handling |
| @vueuse/core | Latest | Vue composables | Reactive utilities for state management |
| crypto.randomUUID() | Built-in | UUID generation | Primary key generation (Workers runtime) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Zod | Valibot, ArkType | Zod has largest ecosystem, Valibot is smaller bundle |
| CASCADE delete | RESTRICT + manual cleanup | CASCADE simpler but riskier, RESTRICT safer but complex |
| R2 direct upload | Pre-signed URLs | Direct simpler for small files, pre-signed for large/client uploads |
| Inline validation | Separate validation layer | Inline faster to write, separate more testable |

**Installation:**
```bash
# Already installed from Phase 1
npm install @hono/zod-validator zod
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── backend/
│   ├── db/
│   │   ├── schema.ts           # Drizzle table definitions
│   │   └── queries.ts          # TenantDB with CRUD methods
│   ├── routes/
│   │   ├── locations.ts        # Location CRUD endpoints
│   │   ├── containers.ts       # Container CRUD endpoints
│   │   └── items.ts            # Item CRUD endpoints
│   ├── validators/
│   │   └── schemas.ts          # Zod validation schemas
│   └── index.ts
├── frontend/
│   ├── components/
│   │   ├── LocationList.vue
│   │   ├── ContainerGrid.vue
│   │   ├── ItemCard.vue
│   │   ├── DeleteDialog.vue    # Reusable confirmation
│   │   └── ColorPicker.vue     # Color label selector
│   ├── composables/
│   │   ├── useLocations.ts     # Location CRUD state
│   │   ├── useContainers.ts    # Container CRUD state
│   │   └── useItems.ts         # Item CRUD state
│   └── pages/
│       ├── Locations.vue       # Location list
│       ├── Containers.vue      # Container list (by location)
│       └── Items.vue           # Item list (by container)
└── shared/
    └── types.ts                # Shared type definitions
```

### Pattern 1: Drizzle Schema with Hierarchical Foreign Keys

**What:** Three-level hierarchy with CASCADE delete and tenant isolation
**When to use:** All hierarchical data models requiring automatic cleanup

**Example:**
```typescript
// Source: https://orm.drizzle.team/docs/indexes-constraints
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

export const locations = sqliteTable('locations', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdIdx: index('locations_user_id_idx').on(table.userId)
}))

export const containers = sqliteTable('containers', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  locationId: text('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  photoKey: text('photo_key'), // R2 key
  colorLabel: text('color_label'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdIdx: index('containers_user_id_idx').on(table.userId),
  locationIdIdx: index('containers_location_id_idx').on(table.locationId)
}))

export const items = sqliteTable('items', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  containerId: text('container_id').notNull().references(() => containers.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  tags: text('tags', { mode: 'json' }).$type<string[]>().default([]),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdIdx: index('items_user_id_idx').on(table.userId),
  containerIdIdx: index('items_container_id_idx').on(table.containerId)
}))

export const itemImages = sqliteTable('item_images', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  itemId: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  imageKey: text('image_key').notNull(), // R2 key
  order: integer('order').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdIdx: index('item_images_user_id_idx').on(table.userId),
  itemIdIdx: index('item_images_item_id_idx').on(table.itemId)
}))
```

### Pattern 2: TenantDB with CRUD Methods

**What:** Centralized query builder enforcing tenant isolation for all CRUD operations
**When to use:** Every database operation (already established in Phase 1)

**Example:**
```typescript
// Extend existing TenantDB class in src/backend/db/queries.ts
import { eq, and } from 'drizzle-orm'
import * as schema from './schema'

export class TenantDB {
  // ... existing user methods from Phase 1 ...

  // Location CRUD
  async getLocations() {
    return this.db.select().from(schema.locations).where(eq(schema.locations.userId, this.tenantId)).all()
  }

  async getLocation(locationId: string) {
    return this.db.select().from(schema.locations)
      .where(and(eq(schema.locations.id, locationId), eq(schema.locations.userId, this.tenantId)))
      .get()
  }

  async createLocation(data: { name: string; description?: string }) {
    return this.db.insert(schema.locations)
      .values({ id: crypto.randomUUID(), ...data, userId: this.tenantId })
      .returning()
      .get()
  }

  async updateLocation(locationId: string, data: { name?: string; description?: string }) {
    return this.db.update(schema.locations)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(schema.locations.id, locationId), eq(schema.locations.userId, this.tenantId)))
      .returning()
      .get()
  }

  async deleteLocation(locationId: string) {
    // CASCADE will auto-delete containers and items
    return this.db.delete(schema.locations)
      .where(and(eq(schema.locations.id, locationId), eq(schema.locations.userId, this.tenantId)))
      .returning()
      .get()
  }

  // Container CRUD (similar pattern)
  async getContainersByLocation(locationId: string) {
    return this.db.select().from(schema.containers)
      .where(and(eq(schema.containers.locationId, locationId), eq(schema.containers.userId, this.tenantId)))
      .all()
  }

  // Item CRUD (similar pattern)
  async getItemsByContainer(containerId: string) {
    return this.db.select().from(schema.items)
      .where(and(eq(schema.items.containerId, containerId), eq(schema.items.userId, this.tenantId)))
      .all()
  }
}
```

### Pattern 3: Hono CRUD Routes with Zod Validation

**What:** REST API endpoints with type-safe validation and error handling
**When to use:** All API routes accepting user input

**Example:**
```typescript
// Source: https://hono.dev/docs/guides/validation
import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { Bindings, Variables } from '@shared/types'

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// Validation schemas
const createLocationSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional()
})

const updateLocationSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional()
})

// List locations
app.get('/api/locations', async (c) => {
  const db = c.get('db')
  const locations = await db.getLocations()
  return c.json(locations)
})

// Get single location
app.get('/api/locations/:id', async (c) => {
  const db = c.get('db')
  const location = await db.getLocation(c.req.param('id'))
  if (!location) return c.json({ error: 'Location not found' }, 404)
  return c.json(location)
})

// Create location
app.post('/api/locations',
  zValidator('json', createLocationSchema),
  async (c) => {
    const db = c.get('db')
    const data = c.req.valid('json')
    const location = await db.createLocation(data)
    return c.json(location, 201)
  }
)

// Update location
app.patch('/api/locations/:id',
  zValidator('json', updateLocationSchema),
  async (c) => {
    const db = c.get('db')
    const data = c.req.valid('json')
    const location = await db.updateLocation(c.req.param('id'), data)
    if (!location) return c.json({ error: 'Location not found' }, 404)
    return c.json(location)
  }
)

// Delete location
app.delete('/api/locations/:id', async (c) => {
  const db = c.get('db')
  const location = await db.deleteLocation(c.req.param('id'))
  if (!location) return c.json({ error: 'Location not found' }, 404)
  return c.json({ success: true })
})

export default app
```

### Pattern 4: Vue Composable for CRUD State

**What:** Reactive state management for CRUD operations with loading and error states
**When to use:** All frontend CRUD operations

**Example:**
```typescript
// Source: https://vuejs.org/guide/reusability/composables
import { ref, computed } from 'vue'
import { ofetch } from 'ofetch'

export function useLocations() {
  const locations = ref<Location[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const api = ofetch.create({ baseURL: '/api', credentials: 'include' })

  async function fetchLocations() {
    loading.value = true
    error.value = null
    try {
      locations.value = await api('/locations')
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to fetch locations'
    } finally {
      loading.value = false
    }
  }

  async function createLocation(data: { name: string; description?: string }) {
    loading.value = true
    error.value = null
    try {
      const location = await api('/locations', { method: 'POST', body: data })
      locations.value.push(location)
      return location
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to create location'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function deleteLocation(id: string) {
    loading.value = true
    error.value = null
    try {
      await api(`/locations/${id}`, { method: 'DELETE' })
      locations.value = locations.value.filter(l => l.id !== id)
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete location'
      throw e
    } finally {
      loading.value = false
    }
  }

  return { locations, loading, error, fetchLocations, createLocation, deleteLocation }
}
```

### Pattern 5: R2 File Upload for Images

**What:** Upload images to R2 and store keys in database
**When to use:** Container photos and item images

**Example:**
```typescript
// Source: https://developers.cloudflare.com/r2/api/workers/workers-api-usage/
// Backend route for image upload
app.post('/api/containers/:id/photo', async (c) => {
  const db = c.get('db')
  const containerId = c.req.param('id')

  // Verify container ownership
  const container = await db.getContainer(containerId)
  if (!container) return c.json({ error: 'Container not found' }, 404)

  // Get uploaded file
  const body = await c.req.parseBody()
  const file = body['file'] as File
  if (!file) return c.json({ error: 'No file provided' }, 400)

  // Validate file type
  if (!file.type.startsWith('image/')) {
    return c.json({ error: 'File must be an image' }, 400)
  }

  // Generate R2 key
  const imageKey = `containers/${containerId}/${crypto.randomUUID()}`

  // Upload to R2
  await c.env.R2_IMAGES.put(imageKey, file.stream(), {
    httpMetadata: { contentType: file.type }
  })

  // Delete old photo if exists
  if (container.photoKey) {
    await c.env.R2_IMAGES.delete(container.photoKey)
  }

  // Update container
  const updated = await db.updateContainer(containerId, { photoKey: imageKey })
  return c.json(updated)
})

// Get image from R2
app.get('/api/images/:key', async (c) => {
  const key = c.req.param('key')
  const object = await c.env.R2_IMAGES.get(key)

  if (!object) return c.notFound()

  return new Response(object.body, {
    headers: { 'Content-Type': object.httpMetadata?.contentType || 'image/jpeg' }
  })
})
```

### Pattern 6: Vuetify Confirmation Dialog

**What:** Reusable confirmation dialog for delete operations
**When to use:** All destructive operations (deletes)

**Example:**
```vue
<!-- Source: https://vuetifyjs.com/en/components/dialogs/ -->
<template lang="pug">
v-dialog(v-model="show" max-width="500")
  v-card
    v-card-title {{ title }}
    v-card-text
      | {{ message }}
      v-list(v-if="details.length" dense)
        v-list-item(v-for="detail in details" :key="detail")
          v-list-item-title {{ detail }}
    v-card-actions
      v-spacer
      v-btn(@click="cancel") Cancel
      v-btn(color="error" @click="confirm") Delete
</template>

<script setup lang="ts">
import { ref } from 'vue'

const show = ref(false)
const title = ref('')
const message = ref('')
const details = ref<string[]>([])
let resolvePromise: (value: boolean) => void

function open(opts: { title: string; message: string; details?: string[] }) {
  show.value = true
  title.value = opts.title
  message.value = opts.message
  details.value = opts.details || []
  return new Promise<boolean>((resolve) => { resolvePromise = resolve })
}

function confirm() {
  show.value = false
  resolvePromise(true)
}

function cancel() {
  show.value = false
  resolvePromise(false)
}

defineExpose({ open })
</script>
```

### Anti-Patterns to Avoid

- **Missing tenant filter in queries:** Every query must filter by userId. CASCADE delete doesn't bypass tenant isolation.
- **Client-side only validation:** Always validate on backend with zod-validator. Frontend validation is UX, not security.
- **Forgetting to delete R2 objects:** When deleting containers/items with images, delete R2 objects to avoid orphaned files and storage costs.
- **No confirmation for CASCADE deletes:** Users must see what will be deleted (e.g., "Delete location and 5 containers?").
- **Direct R2 URL in frontend:** Use backend proxy route for images to control access and avoid exposing R2 bucket structure.
- **Generic error messages:** Return specific validation errors from zod-validator, not "Invalid input".

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Request validation | Custom validation functions | @hono/zod-validator | Type-safe schemas, error formatting, early rejection |
| Form validation | Manual validation state | Vuetify form rules + zod schemas | Built-in error display, reactive validation |
| Confirmation dialogs | Inline confirm() calls | Reusable dialog component with promises | Consistent UX, detailed warnings, async/await pattern |
| UUID generation | Custom ID generation | crypto.randomUUID() | Secure, built-in Workers API, RFC 4122 v4 |
| Cascade delete counting | Manual COUNT queries | Database triggers or frontend pre-check | Automatic, no duplicate logic |
| File upload UI | Custom file input styling | Vuetify v-file-input | Drag-drop, validation, preview built-in |
| Color selection | Text input for hex codes | Vuetify v-color-picker | Visual selection, presets, accessibility |

**Key insight:** Foreign key CASCADE is database-level automation that prevents orphaned records. Manual cleanup requires transaction logic, rollback handling, and failure recovery. Let the database handle referential integrity.

## Common Pitfalls

### Pitfall 1: CASCADE Delete Without Frontend Warning

**What goes wrong:** User deletes a location expecting to remove just the location, but CASCADE silently deletes all containers and items, causing data loss surprise.

**Why it happens:** Database CASCADE happens automatically without application-level notification. Users don't see impact before confirming.

**How to avoid:**
- Before delete, query child counts (e.g., "SELECT COUNT(*) FROM containers WHERE locationId = ?")
- Show confirmation dialog listing what will be deleted ("3 containers, 12 items")
- Consider "soft delete" with deletedAt column for recovery
- Log all cascade deletes for audit trail

**Warning signs:**
- Users complaining about "missing" data after deletes
- No confirmation dialogs for destructive operations
- Delete button immediately triggers API call

### Pitfall 2: D1 Foreign Key Not Enforced

**What goes wrong:** Foreign key constraints don't work, allowing orphaned records or failed inserts without clear errors.

**Why it happens:** D1 enforces foreign keys by default, but migrations or schema issues can break constraints. Unlike SQLite, you cannot disable enforcement with PRAGMA foreign_keys = OFF.

**How to avoid:**
- Verify constraints after migrations: test inserting invalid foreign keys
- Use PRAGMA defer_foreign_keys = ON during complex migrations
- Always include foreign key columns in indexes for performance
- Test delete operations to confirm CASCADE behavior works

**Warning signs:**
- Orphaned records appearing in database
- No error when inserting invalid foreign key values
- Migration errors about "cannot drop table" due to foreign keys

### Pitfall 3: JSON Column Type Confusion in SQLite

**What goes wrong:** Tags stored as string "['tag1','tag2']" instead of proper JSON array, breaking frontend parsing.

**Why it happens:** SQLite doesn't have native JSON type. Must use text({ mode: 'json' }) and explicit .$type<string[]>() typing.

**How to avoid:**
```typescript
// WRONG: Stores as string
tags: text('tags')

// CORRECT: Stores as JSON, typed as array
tags: text('tags', { mode: 'json' }).$type<string[]>().default([])
```
- Use sql\`(json_array())\` for empty array default in SQLite
- Always specify TypeScript type with .$type<T>()
- Query with JSON functions: json_each(), json_array_length()

**Warning signs:**
- Frontend JSON.parse() errors when reading tags
- Tags appearing as string instead of array
- Cannot query individual tags with SQL

### Pitfall 4: R2 File Orphans After Delete Failure

**What goes wrong:** R2 image uploaded successfully, but database insert fails. Orphaned file remains in R2, incurring storage costs.

**Why it happens:** Upload and database operations happen in sequence without transaction. R2 doesn't support transactions with D1.

**How to avoid:**
- Upload to R2 AFTER successful database insert
- Use temporary keys, move to permanent location on commit
- Store upload state in database, run cleanup job for orphans
- Alternative: Generate key first, insert DB record, then upload (rollback DB if upload fails)

**Warning signs:**
- R2 bucket size growing faster than database records
- Upload success but image doesn't appear in UI
- Database errors during image upload

### Pitfall 5: Missing Indexes on Foreign Keys

**What goes wrong:** Queries like "get all containers in location" become slow as data grows, hitting D1 query limits.

**Why it happens:** D1 automatically indexes foreign key columns, but explicit indexes improve query planner confidence and add clarity.

**How to avoid:**
- Create explicit indexes on all foreign key columns
- Index userId on every multi-tenant table
- Use EXPLAIN QUERY PLAN to verify index usage
- Monitor D1 query duration metrics in production

**Warning signs:**
- Slow response times for filtered queries
- D1 query duration increasing with data volume
- EXPLAIN showing SCAN instead of SEARCH

### Pitfall 6: Zod Validation Errors Not User-Friendly

**What goes wrong:** Validation fails with cryptic error like "Expected string, received undefined" instead of "Name is required".

**Why it happens:** Default zod error messages are developer-focused, not user-focused.

**How to avoid:**
```typescript
// Add custom error messages
const schema = z.object({
  name: z.string({ required_error: 'Name is required' })
    .min(1, 'Name cannot be empty')
    .max(100, 'Name must be 100 characters or less'),
  description: z.string().max(500, 'Description too long').optional()
})

// Custom error handler in zValidator
zValidator('json', schema, (result, c) => {
  if (!result.success) {
    return c.json({
      error: 'Validation failed',
      details: result.error.flatten()
    }, 400)
  }
})
```

**Warning signs:**
- Users confused by error messages
- Validation errors showing field paths like "body.name[0]"
- No distinction between missing vs invalid values

## Code Examples

Verified patterns from official sources:

### Complete Location CRUD Endpoint

```typescript
// Source: Hono + Drizzle + Zod integration
import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'

const locationSchemas = {
  create: z.object({
    name: z.string().min(1, 'Name required').max(100),
    description: z.string().max(500).optional()
  }),
  update: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional()
  })
}

export const locationsRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>()

locationsRouter.get('/', async (c) => {
  const db = c.get('db')
  const locations = await db.getLocations()
  return c.json(locations)
})

locationsRouter.post('/', zValidator('json', locationSchemas.create), async (c) => {
  const db = c.get('db')
  const data = c.req.valid('json')
  const location = await db.createLocation(data)
  return c.json(location, 201)
})

locationsRouter.patch('/:id', zValidator('json', locationSchemas.update), async (c) => {
  const db = c.get('db')
  const location = await db.updateLocation(c.req.param('id'), c.req.valid('json'))
  if (!location) return c.json({ error: 'Not found' }, 404)
  return c.json(location)
})

locationsRouter.delete('/:id', async (c) => {
  const db = c.get('db')
  const location = await db.deleteLocation(c.req.param('id'))
  if (!location) return c.json({ error: 'Not found' }, 404)
  return c.json({ success: true })
})
```

### Drizzle Migration Generation

```bash
# Source: https://orm.drizzle.team/docs/connect-cloudflare-d1

# 1. Update schema.ts with new tables
# 2. Generate migration
npx drizzle-kit generate

# 3. Apply to local D1
wrangler d1 migrations apply DB --local

# 4. Test locally
# 5. Apply to production
wrangler d1 migrations apply DB --remote
```

### Vue Component with CRUD and Confirmation

```vue
<!-- Source: Vuetify 3 + Vue 3 Composition API -->
<template lang="pug">
v-container
  v-row
    v-col
      v-btn(color="primary" @click="showCreateDialog = true") Add Location

  v-list(v-if="!loading")
    v-list-item(v-for="loc in locations" :key="loc.id")
      v-list-item-title {{ loc.name }}
      v-list-item-subtitle {{ loc.description }}
      template(v-slot:append)
        v-btn(icon="mdi-delete" @click="handleDelete(loc)")

  DeleteDialog(ref="deleteDialog")
  LocationDialog(v-model="showCreateDialog" @save="handleCreate")
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useLocations } from '@/composables/useLocations'
import DeleteDialog from '@/components/DeleteDialog.vue'
import LocationDialog from '@/components/LocationDialog.vue'

const { locations, loading, fetchLocations, deleteLocation } = useLocations()
const deleteDialog = ref()
const showCreateDialog = ref(false)

onMounted(() => fetchLocations())

async function handleDelete(location: Location) {
  // Could fetch child counts here for detailed warning
  const confirmed = await deleteDialog.value.open({
    title: 'Delete Location',
    message: `Delete "${location.name}"? This will also delete all containers and items in this location.`,
    details: [] // Could add: ['5 containers', '23 items']
  })

  if (confirmed) {
    await deleteLocation(location.id)
  }
}

async function handleCreate(data: { name: string; description?: string }) {
  await createLocation(data)
  showCreateDialog.value = false
}
</script>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual validation | Zod + @hono/zod-validator | 2023-2024 | Type-safe validation, auto error formatting |
| SQL CASCADE without warning | Pre-check + confirmation dialogs | Ongoing | Better UX, prevents accidental data loss |
| PRAGMA foreign_keys = OFF | PRAGMA defer_foreign_keys = ON | D1 specific | D1 doesn't allow disabling FK, only deferring |
| Separate file upload service | R2 integrated in Workers | 2022+ | No external dependencies, simpler architecture |
| Pinia for simple CRUD | Composables with reactivity API | 2023+ | Less boilerplate for simple cases |
| Manual UUID v4 generation | crypto.randomUUID() | Workers runtime | Built-in, no dependencies |

**Deprecated/outdated:**
- **SQLite PRAGMA foreign_keys = OFF in D1:** D1 always enforces foreign keys, use defer_foreign_keys instead
- **Blob JSON mode:** Use text({ mode: 'json' }) instead for SQLite JSON columns (JSON functions don't work with blob)
- **Client-side only validation:** RFC 9457 Problem Details and backend validation now standard

## Open Questions

Things that couldn't be fully resolved:

1. **Optimistic UI updates for CRUD**
   - What we know: TanStack Query (Vue Query) supports optimistic updates with rollback
   - What's unclear: Whether complexity is worth it for simple CRUD (some sources warn against it)
   - Recommendation: Start without optimistic updates. Add if users complain about perceived slowness.

2. **R2 transaction coordination with D1**
   - What we know: R2 and D1 don't support distributed transactions
   - What's unclear: Best pattern for upload-then-DB or DB-then-upload
   - Recommendation: DB insert first with pending state, upload to R2, update DB. Cleanup job for stuck "pending" records.

3. **Cascade delete count query performance**
   - What we know: Need to count children before delete for confirmation dialog
   - What's unclear: Performance impact of multiple COUNT queries at scale
   - Recommendation: Single query with LEFT JOIN and COUNT for all levels. Monitor performance, add caching if needed.

4. **File upload progress tracking**
   - What we know: R2 put() is single operation, no built-in progress events
   - What's unclear: Whether frontend can track upload progress through Workers
   - Recommendation: Use indeterminate loading spinner for uploads. Consider pre-signed URLs if progress tracking becomes critical.

## Sources

### Primary (HIGH confidence)
- [Drizzle ORM Indexes & Constraints](https://orm.drizzle.team/docs/indexes-constraints) - Foreign key definition
- [Drizzle ORM Delete Operations](https://orm.drizzle.team/docs/delete) - Delete syntax and patterns
- [Drizzle ORM SQLite Column Types](https://orm.drizzle.team/docs/column-types/sqlite) - JSON mode, timestamps
- [Drizzle ORM Empty Array Default](https://orm.drizzle.team/docs/guides/empty-array-default-value) - JSON array defaults
- [Cloudflare D1 Foreign Keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/) - CASCADE options, PRAGMA behavior
- [Cloudflare R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/) - put/get/delete operations
- [Cloudflare Workers Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/) - crypto.randomUUID()
- [Hono Validation Guide](https://hono.dev/docs/guides/validation) - zod-validator patterns
- [Vuetify File Input](https://vuetifyjs.com/en/components/file-inputs/) - File upload component
- [Vuetify Color Picker](https://vuetifyjs.com/en/components/color-pickers/) - Color selection component
- [Vuetify Dialogs](https://vuetifyjs.com/en/components/dialogs/) - Confirmation dialog patterns
- [Vue Composables Guide](https://vuejs.org/guide/reusability/composables) - Composable patterns
- [Vue State Management](https://vuejs.org/guide/scaling-up/state-management) - Reactive state patterns

### Secondary (MEDIUM confidence)
- [Drizzle PostgreSQL Best Practices 2025](https://gist.github.com/productdevbook/7c9ce3bbeb96b3fabc3c7c2aa2abc717) - General ORM patterns
- [Liran Tal: Cloudflare R2 Pre-signed URL Uploads with Hono](https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono) - R2 upload patterns
- [REST API CRUD Design Patterns](https://zuplo.com/learning-center/restful-api-with-crud) - REST conventions
- [Best Practices for API Error Handling](https://blog.postman.com/best-practices-for-api-error-handling/) - Error response patterns
- [Google AIP-135: Delete Methods](https://google.aip.dev/135) - CASCADE delete with force parameter
- [REST API Nested Resources Best Practices](https://www.moesif.com/blog/technical/api-design/REST-API-Design-Best-Practices-for-Sub-and-Nested-Resources/) - Hierarchical URL design
- [TanStack Query Vue Optimistic Updates](https://tanstack.com/query/v5/docs/framework/vue/guides/optimistic-updates) - Optimistic UI patterns
- [Breadcrumbs Design Guidelines](https://www.nngroup.com/articles/breadcrumbs/) - Hierarchical navigation UX

### Tertiary (LOW confidence)
- [GitHub: Drizzle D1 Foreign Key Bug](https://github.com/drizzle-team/drizzle-orm/issues/4089) - Community issue discussion
- [Vuetify Confirm Dialog Component Gist](https://gist.github.com/eolant/ba0f8a5c9135d1a146e1db575276177d) - Community pattern
- [vuetify3-dialog Plugin](https://github.com/ThomasLeconte/vuetify3-dialog) - Third-party dialog library

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Drizzle, Hono, Zod all officially documented with D1/Workers
- Architecture: HIGH - Patterns verified with official docs and existing Phase 1 implementation
- Pitfalls: HIGH - Foreign key behavior, JSON columns, R2 orphans well-documented

**Research date:** 2026-01-22
**Valid until:** ~2026-02-22 (30 days - stable technologies, check for Drizzle/Hono minor updates)
