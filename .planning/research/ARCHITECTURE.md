# Architecture Patterns

**Domain:** PWA for organizing physical belongings into storage containers
**Stack:** Vue 3 + Vuetify + Hono + Cloudflare Workers + D1 + R2
**Researched:** 2026-01-21
**Confidence:** HIGH

## Executive Summary

StorageOrganizer follows a **monorepo architecture** with clear frontend/backend separation, shared TypeScript types, and Cloudflare Workers bindings for D1 (database), R2 (images), and KV (sessions). The Vue 3 SPA is served as static assets with a Hono backend handling API routes, OAuth, and resource access. This architecture supports offline-first PWA capabilities with IndexedDB for client-side persistence and sync.

**Key architectural decisions:**
- Monorepo with workspace packages for clean separation
- Repository pattern for offline-first data access
- Shared types package for E2E type safety
- Service Worker + IndexedDB for offline capability
- Drizzle ORM for type-safe D1 queries
- Google OAuth with KV-backed sessions

---

## Recommended Project Structure

```
StorageOrganizer/
├── package.json                    # Root workspace config (pnpm/npm workspaces)
├── wrangler.jsonc                  # Cloudflare Workers config
├── drizzle.config.ts               # Drizzle ORM config for D1 migrations
├── tsconfig.json                   # Root TypeScript config
│
├── packages/
│   ├── shared/                     # Shared types and utilities
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── types/              # API request/response types
│   │       │   ├── api.ts          # API contract types
│   │       │   ├── models.ts       # Domain models (User, Location, Container, Item)
│   │       │   └── auth.ts         # Auth types (Session, GoogleProfile)
│   │       └── utils/              # Shared utilities (validation, constants)
│   │           └── validation.ts
│   │
│   ├── frontend/                   # Vue 3 SPA
│   │   ├── package.json
│   │   ├── vite.config.ts          # Vite + Cloudflare plugin + PWA plugin
│   │   ├── index.html
│   │   ├── public/
│   │   │   ├── manifest.json       # PWA manifest
│   │   │   └── icons/
│   │   └── src/
│   │       ├── main.ts
│   │       ├── App.vue
│   │       ├── router/
│   │       │   └── index.ts        # Vue Router (hash mode for SPA)
│   │       ├── pages/              # Route components (<300 lines each)
│   │       │   ├── Home.vue
│   │       │   ├── LocationList.vue
│   │       │   ├── ContainerDetail.vue
│   │       │   ├── ItemCapture.vue
│   │       │   └── Search.vue
│   │       ├── components/         # Reusable UI components
│   │       │   ├── CameraCapture.vue
│   │       │   ├── ImagePreviewList.vue
│   │       │   └── ContainerCard.vue
│   │       ├── composables/        # VueUse-style composables
│   │       │   ├── useAuth.ts      # Auth state + Google OAuth flow
│   │       │   ├── useApi.ts       # API client wrapper (ofetch)
│   │       │   ├── useRepository.ts # Offline-first data access layer
│   │       │   ├── useCamera.ts    # Camera capture logic
│   │       │   └── useSync.ts      # Background sync coordination
│   │       ├── stores/             # Pinia stores (minimal, use composables first)
│   │       │   └── user.ts         # User session store
│   │       ├── services/
│   │       │   ├── db.ts           # IndexedDB wrapper (Dexie or idb)
│   │       │   ├── api.ts          # ofetch client with interceptors
│   │       │   └── sw.ts           # Service Worker registration
│   │       └── types/
│   │           └── env.d.ts        # Vite env types
│   │
│   └── backend/                    # Hono API on Cloudflare Workers
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts            # Worker entry point (Hono app setup)
│           ├── bindings.ts         # TypeScript types for Cloudflare bindings
│           ├── routes/             # API route handlers (<300 lines each)
│           │   ├── auth.ts         # /api/auth/* - Google OAuth flow
│           │   ├── locations.ts    # /api/locations/*
│           │   ├── containers.ts   # /api/containers/*
│           │   ├── items.ts        # /api/items/*
│           │   └── images.ts       # /api/images/* - R2 upload/download
│           ├── middleware/
│           │   ├── auth.ts         # Session validation via KV lookup
│           │   └── error.ts        # Global error handler
│           ├── services/
│           │   ├── db.ts           # Drizzle ORM client initialization
│           │   ├── storage.ts      # R2 operations (upload, get, delete)
│           │   └── session.ts      # KV session management
│           └── schema/
│               └── index.ts        # Drizzle schema definitions
│
└── migrations/                     # Drizzle-generated SQL migrations
    ├── 0000_initial.sql
    └── meta/
```

**File size constraint compliance:**
- Each route file handles one resource (<300 lines)
- Composables split by concern (auth, api, repository, camera, sync)
- Components stay focused and decomposed

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                         │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │  Vue 3 SPA   │  │   Service    │  │   IndexedDB        │    │
│  │  (Vuetify)   │◄─┤   Worker     │  │   (local storage)  │    │
│  └───────┬──────┘  └──────────────┘  └─────────▲──────────┘    │
│          │                                      │                │
│          │ ofetch API calls            Repository Pattern       │
│          │                                      │                │
└──────────┼──────────────────────────────────────┼────────────────┘
           │                                      │
           │ HTTPS                                │ Sync on reconnect
           ▼                                      │
┌─────────────────────────────────────────────────┼────────────────┐
│              CLOUDFLARE WORKERS                 │                │
├─────────────────────────────────────────────────┼────────────────┤
│  ┌──────────────────────────────────────────────▼─────────────┐ │
│  │               Hono API Server                              │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌─────────────────┐  │ │
│  │  │ Auth Routes  │  │ Data Routes  │  │  Image Routes   │  │ │
│  │  │ (OAuth flow) │  │ (CRUD API)   │  │  (R2 multipart) │  │ │
│  │  └──────┬───────┘  └──────┬───────┘  └────────┬────────┘  │ │
│  │         │                 │                    │           │ │
│  │  ┌──────▼─────────────────▼────────────────────▼────────┐ │ │
│  │  │           Auth Middleware (KV session check)         │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  └────────┬──────────────────┬─────────────────────┬─────────┘ │
│           │                  │                     │            │
│     ┌─────▼────┐      ┌──────▼──────┐      ┌──────▼──────┐    │
│     │ KV Store │      │ D1 Database │      │  R2 Bucket  │    │
│     │(sessions)│      │(SQLite/ORM) │      │   (images)  │    │
│     └──────────┘      └─────────────┘      └─────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Component Boundaries

### Frontend (Vue 3 SPA)

| Component | Responsibility | Communicates With |
|-----------|----------------|-------------------|
| **Pages** | Route-level views, layout composition | Composables, Components |
| **Components** | Reusable UI elements (camera, cards, lists) | Props/events, Composables |
| **Composables** | Reactive logic (auth, API client, repository, camera) | Services, Stores |
| **Services** | Infrastructure (IndexedDB, ofetch client, SW registration) | Backend API, IndexedDB |
| **Stores (Pinia)** | Global singleton state (user session only) | Composables |
| **Service Worker** | Asset caching, offline handling | IndexedDB, Cache API |

**Key principle:** Composables handle most state logic (non-singleton). Pinia only for user session (singleton).

### Backend (Hono on Workers)

| Component | Responsibility | Communicates With |
|-----------|----------------|-------------------|
| **Routes** | HTTP handlers for REST endpoints | Middleware, Services |
| **Middleware** | Auth validation, error handling | KV (sessions), Routes |
| **Services/db** | Drizzle ORM client, query logic | D1 Database |
| **Services/storage** | R2 operations (upload, get, delete) | R2 Bucket |
| **Services/session** | Session CRUD via KV | KV Store |
| **Schema** | Drizzle schema definitions (tables, relations) | Services/db |

**Key principle:** Routes are thin handlers. Business logic in services. Bindings accessed via `c.env`.

### Shared Package

| Component | Responsibility | Used By |
|-----------|----------------|---------|
| **types/models** | Domain models (User, Location, Container, Item) | Frontend, Backend |
| **types/api** | Request/Response contracts | Frontend (API client), Backend (routes) |
| **types/auth** | Session, GoogleProfile types | Frontend (auth composable), Backend (auth routes) |
| **utils/validation** | Shared validation logic | Frontend (forms), Backend (route validation) |

**Key principle:** E2E type safety. API contract defined in shared package, consumed by both sides.

---

## Data Flow Patterns

### 1. Offline-First Repository Pattern

**Problem:** PWA must work offline, sync when online.

**Solution:** Repository layer abstracts data source (local IndexedDB vs remote API).

```typescript
// Frontend: composables/useRepository.ts
export function useRepository<T>(resource: string) {
  const isOnline = useOnline() // VueUse composable

  async function fetchAll(): Promise<T[]> {
    // Try local first
    const local = await db[resource].toArray()

    if (isOnline.value) {
      try {
        // Fetch from API, update local cache
        const remote = await api.get(`/api/${resource}`)
        await db[resource].clear()
        await db[resource].bulkAdd(remote)
        return remote
      } catch (err) {
        // Fallback to local on network error
        return local
      }
    }

    return local
  }

  async function create(data: Partial<T>): Promise<T> {
    const id = crypto.randomUUID()
    const record = { ...data, id, _pendingSync: !isOnline.value }

    // Always save locally first
    await db[resource].add(record)

    if (isOnline.value) {
      try {
        const created = await api.post(`/api/${resource}`, data)
        await db[resource].put({ ...created, _pendingSync: false })
        return created
      } catch (err) {
        // Already saved locally, will sync later
      }
    }

    return record as T
  }

  return { fetchAll, create, /* update, delete */ }
}
```

**Data flow:**
1. UI calls `repository.create()`
2. Repository writes to IndexedDB immediately (optimistic UI)
3. If online, POST to API and update IndexedDB with server response
4. If offline, mark `_pendingSync: true` for later sync
5. Background sync (via Service Worker or composable) retries pending items

### 2. API Client with Interceptors

**Problem:** Consistent error handling, auth headers, retry logic.

**Solution:** Centralized ofetch client with interceptors.

```typescript
// Frontend: services/api.ts
import { ofetch } from 'ofetch'
import type { ApiError } from '@storageorganizer/shared/types/api'

export const api = ofetch.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  retry: 2,
  retryDelay: 500,
  retryStatusCodes: [408, 409, 425, 429, 500, 502, 503, 504],

  async onRequest({ options }) {
    // Add auth header from session
    const session = useUserStore().session
    if (session?.token) {
      options.headers = {
        ...options.headers,
        Authorization: `Bearer ${session.token}`
      }
    }
  },

  async onResponseError({ response }) {
    const error: ApiError = {
      status: response.status,
      message: response._data?.message || 'Unknown error',
      data: response._data
    }

    if (response.status === 401) {
      // Clear session, redirect to login
      useUserStore().logout()
    }

    throw error
  }
})
```

**Data flow:**
1. Composable calls `api.get('/locations')`
2. Interceptor adds Authorization header
3. Request sent to Hono backend
4. On 401, interceptor clears session and redirects
5. On network error, ofetch retries with exponential backoff

### 3. Google OAuth Flow

**Problem:** Authenticate user, maintain session across requests.

**Solution:** OAuth 2.0 flow with KV-backed sessions.

```typescript
// Backend: routes/auth.ts (simplified)
app.get('/api/auth/google', async (c) => {
  const state = crypto.randomUUID()
  const codeVerifier = generateCodeVerifier()
  const codeChallenge = await generateCodeChallenge(codeVerifier)

  // Store state + verifier in KV (5 min TTL)
  await c.env.KV.put(`oauth:${state}`, codeVerifier, { expirationTtl: 300 })

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authUrl.searchParams.set('client_id', c.env.GOOGLE_CLIENT_ID)
  authUrl.searchParams.set('redirect_uri', c.env.GOOGLE_REDIRECT_URI)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('scope', 'openid email profile')
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('code_challenge', codeChallenge)
  authUrl.searchParams.set('code_challenge_method', 'S256')

  return c.redirect(authUrl.toString())
})

app.get('/api/auth/callback', async (c) => {
  const { code, state } = c.req.query()

  // Verify state, retrieve code verifier
  const codeVerifier = await c.env.KV.get(`oauth:${state}`)
  if (!codeVerifier) throw new Error('Invalid state')

  // Exchange code for tokens
  const tokens = await exchangeCodeForTokens(code, codeVerifier, c.env)

  // Get user profile
  const profile = await getGoogleProfile(tokens.access_token)

  // Create/update user in D1
  const user = await upsertUser(profile, c.env.DB)

  // Create session in KV (30 day TTL)
  const sessionId = crypto.randomUUID()
  await c.env.KV.put(`session:${sessionId}`, JSON.stringify({ userId: user.id }), {
    expirationTtl: 30 * 24 * 60 * 60
  })

  // Set cookie, redirect to app
  setCookie(c, 'session', sessionId, { httpOnly: true, secure: true, sameSite: 'Lax' })
  return c.redirect('/')
})
```

**Data flow:**
1. Frontend redirects to `/api/auth/google`
2. Backend generates PKCE challenge, stores verifier in KV, redirects to Google
3. User authenticates with Google
4. Google redirects to `/api/auth/callback?code=...&state=...`
5. Backend verifies state, exchanges code for tokens, fetches profile
6. Backend upserts user in D1, creates session in KV, sets cookie
7. Frontend receives cookie, makes authenticated API calls

### 4. Image Upload (R2 Multipart)

**Problem:** Upload large images (>25MB) to R2 from frontend.

**Solution:** Multipart upload with pre-signed URLs.

```typescript
// Backend: routes/images.ts
app.post('/api/images/upload-url', authMiddleware, async (c) => {
  const { filename, contentType } = await c.req.json()

  const key = `${c.get('userId')}/${crypto.randomUUID()}-${filename}`

  // Create multipart upload
  const upload = await c.env.R2.createMultipartUpload(key, {
    httpMetadata: { contentType }
  })

  // Generate pre-signed URLs for parts (max 5GB/part, up to 10,000 parts)
  const uploadUrls = []
  for (let i = 0; i < 10; i++) { // Max 10 parts for simplicity
    const uploadUrl = await upload.uploadPart(i + 1)
    uploadUrls.push(uploadUrl)
  }

  return c.json({ uploadId: upload.uploadId, key, uploadUrls })
})

app.post('/api/images/complete', authMiddleware, async (c) => {
  const { key, uploadId, parts } = await c.req.json()

  const upload = c.env.R2.resumeMultipartUpload(key, uploadId)
  await upload.complete(parts)

  return c.json({ key, url: `/api/images/${key}` })
})
```

**Frontend:**
```typescript
// composables/useImageUpload.ts
export function useImageUpload() {
  async function uploadImage(file: File) {
    // 1. Request upload URLs
    const { uploadId, key, uploadUrls } = await api.post('/api/images/upload-url', {
      filename: file.name,
      contentType: file.type
    })

    // 2. Split file into chunks, upload to pre-signed URLs
    const chunkSize = 5 * 1024 * 1024 // 5MB chunks
    const chunks = Math.ceil(file.size / chunkSize)
    const parts = []

    for (let i = 0; i < chunks; i++) {
      const start = i * chunkSize
      const end = Math.min(start + chunkSize, file.size)
      const chunk = file.slice(start, end)

      const response = await fetch(uploadUrls[i], {
        method: 'PUT',
        body: chunk
      })

      parts.push({
        partNumber: i + 1,
        etag: response.headers.get('ETag')
      })
    }

    // 3. Complete upload
    const { url } = await api.post('/api/images/complete', { key, uploadId, parts })
    return url
  }

  return { uploadImage }
}
```

**Data flow:**
1. User selects image in frontend
2. Frontend requests upload URLs from backend
3. Backend creates multipart upload in R2, returns pre-signed URLs
4. Frontend splits file into chunks, uploads directly to R2 via pre-signed URLs
5. Frontend notifies backend to complete upload
6. Backend finalizes multipart upload, returns image URL

### 5. Background Sync

**Problem:** Sync pending changes when connection restored.

**Solution:** Service Worker Background Sync API + composable.

```typescript
// Frontend: composables/useSync.ts
export function useSync() {
  const isOnline = useOnline()

  async function syncPendingChanges() {
    if (!isOnline.value) return

    // Get all records marked _pendingSync
    const pendingItems = await db.items.where('_pendingSync').equals(true).toArray()
    const pendingContainers = await db.containers.where('_pendingSync').equals(true).toArray()

    // Sync in order (containers first, then items)
    for (const container of pendingContainers) {
      try {
        const created = await api.post('/api/containers', container)
        await db.containers.put({ ...created, _pendingSync: false })
      } catch (err) {
        // Leave pending, retry later
      }
    }

    for (const item of pendingItems) {
      try {
        const created = await api.post('/api/items', item)
        await db.items.put({ ...created, _pendingSync: false })
      } catch (err) {
        // Leave pending, retry later
      }
    }
  }

  // Auto-sync when coming online
  watch(isOnline, (online) => {
    if (online) syncPendingChanges()
  })

  return { syncPendingChanges }
}
```

**Data flow:**
1. User creates item while offline → saved to IndexedDB with `_pendingSync: true`
2. Connection restored → `useOnline()` detects change
3. `useSync()` watcher triggers `syncPendingChanges()`
4. Pending records synced to API in dependency order
5. IndexedDB updated with server IDs, `_pendingSync: false`

---

## Cloudflare Workers Bindings Setup

### wrangler.jsonc Configuration

```jsonc
{
  "name": "storageorganizer-api",
  "main": "packages/backend/src/index.ts",
  "compatibility_date": "2026-01-21",
  "node_compat": true,

  // D1 Database binding
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "storageorganizer_db",
      "database_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
      "migrations_dir": "migrations",
      "migrations_table": "drizzle_migrations"
    }
  ],

  // R2 Bucket binding
  "r2_buckets": [
    {
      "binding": "R2",
      "bucket_name": "storageorganizer-images",
      "preview_bucket_name": "storageorganizer-images-preview"
    }
  ],

  // KV Namespace binding (sessions)
  "kv_namespaces": [
    {
      "binding": "KV",
      "id": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "preview_id": "yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy"
    }
  ],

  // Environment variables (secrets via wrangler secret put)
  "vars": {
    "GOOGLE_CLIENT_ID": "your-client-id.apps.googleusercontent.com",
    "GOOGLE_REDIRECT_URI": "https://your-domain.com/api/auth/callback"
  },

  // Static assets (Vue build output)
  "assets": {
    "directory": "packages/frontend/dist",
    "not_found_handling": "single-page-application"
  }
}
```

### TypeScript Bindings Type

```typescript
// Backend: src/bindings.ts
export type Bindings = {
  DB: D1Database
  R2: R2Bucket
  KV: KVNamespace
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string // Secret, not in wrangler.jsonc
  GOOGLE_REDIRECT_URI: string
}

// Use in Hono app
import type { Bindings } from './bindings'

const app = new Hono<{ Bindings: Bindings }>()

app.get('/example', async (c) => {
  const db = c.env.DB         // Type: D1Database
  const r2 = c.env.R2         // Type: R2Bucket
  const kv = c.env.KV         // Type: KVNamespace
  const clientId = c.env.GOOGLE_CLIENT_ID // Type: string
})
```

---

## Drizzle ORM Setup

### drizzle.config.ts

```typescript
import type { Config } from 'drizzle-kit'

export default {
  schema: './packages/backend/src/schema/index.ts',
  out: './migrations',
  dialect: 'sqlite',
  driver: 'd1-http',
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID!,
    databaseId: process.env.CLOUDFLARE_DATABASE_ID!,
    token: process.env.CLOUDFLARE_API_TOKEN!
  }
} satisfies Config
```

### Schema Example

```typescript
// Backend: src/schema/index.ts
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { relations } from 'drizzle-orm'

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  picture: text('picture'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
})

export const locations = sqliteTable('locations', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
})

export const containers = sqliteTable('containers', {
  id: text('id').primaryKey(),
  locationId: text('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  photoKey: text('photo_key'), // R2 key
  colorLabel: text('color_label'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
})

export const items = sqliteTable('items', {
  id: text('id').primaryKey(),
  containerId: text('container_id').references(() => containers.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description'),
  tags: text('tags'), // JSON array
  imageKeys: text('image_keys'), // JSON array of R2 keys
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
})

// Relations for joins
export const usersRelations = relations(users, ({ many }) => ({
  locations: many(locations)
}))

export const locationsRelations = relations(locations, ({ one, many }) => ({
  user: one(users, { fields: [locations.userId], references: [users.id] }),
  containers: many(containers)
}))

export const containersRelations = relations(containers, ({ one, many }) => ({
  location: one(locations, { fields: [containers.locationId], references: [locations.id] }),
  items: many(items)
}))

export const itemsRelations = relations(items, ({ one }) => ({
  container: one(containers, { fields: [items.containerId], references: [containers.id] })
}))
```

### Running Migrations

```bash
# Generate migration from schema changes
npx drizzle-kit generate

# Apply migrations locally (dev)
wrangler d1 migrations apply storageorganizer_db --local

# Apply migrations to production
wrangler d1 migrations apply storageorganizer_db --remote
```

---

## Build Order and Dependencies

### Phase 1: Foundation
**What:** Workspace setup, shared types, basic Hono server

**Build order:**
1. Initialize monorepo (pnpm workspace)
2. Create `packages/shared` with basic types
3. Create `packages/backend` with Hono + Cloudflare bindings types
4. Create `packages/frontend` with Vite + Vue 3
5. Configure wrangler.jsonc with bindings

**Dependencies:**
- None (greenfield)

**Deliverable:** Hello World API + Vue app talking to each other

---

### Phase 2: Database Layer
**What:** D1 setup, Drizzle ORM, schema, migrations

**Build order:**
1. Install Drizzle ORM and create `drizzle.config.ts`
2. Define schema in `backend/src/schema/index.ts`
3. Generate initial migration
4. Create D1 database with wrangler
5. Apply migrations
6. Build database service (`backend/src/services/db.ts`)

**Dependencies:**
- Phase 1 (needs Hono server + bindings)

**Deliverable:** CRUD API for locations/containers/items

---

### Phase 3: Authentication
**What:** Google OAuth flow, session management via KV

**Build order:**
1. Configure Google OAuth credentials
2. Add KV namespace binding to wrangler.jsonc
3. Build auth routes (`backend/src/routes/auth.ts`)
4. Build session service (`backend/src/services/session.ts`)
5. Build auth middleware (`backend/src/middleware/auth.ts`)
6. Build frontend auth composable (`frontend/src/composables/useAuth.ts`)

**Dependencies:**
- Phase 2 (needs users table in D1)

**Deliverable:** Users can sign in with Google, session persists

---

### Phase 4: Image Storage
**What:** R2 image upload/download, multipart support

**Build order:**
1. Add R2 bucket binding to wrangler.jsonc
2. Build storage service (`backend/src/services/storage.ts`)
3. Build image routes (`backend/src/routes/images.ts`)
4. Build frontend image upload composable (`frontend/src/composables/useImageUpload.ts`)

**Dependencies:**
- Phase 3 (needs auth middleware)

**Deliverable:** Users can upload images to R2, associate with containers/items

---

### Phase 5: Camera Capture
**What:** Frontend camera access, preview list, batch assignment

**Build order:**
1. Build camera composable (`frontend/src/composables/useCamera.ts`)
2. Build CameraCapture component
3. Build ImagePreviewList component
4. Build ItemCapture page with batch workflow

**Dependencies:**
- Phase 4 (needs image upload)

**Deliverable:** Users can capture multiple photos, preview, assign to containers

---

### Phase 6: Offline-First PWA
**What:** IndexedDB, Service Worker, repository pattern, background sync

**Build order:**
1. Install IndexedDB wrapper (Dexie or idb)
2. Build database service (`frontend/src/services/db.ts`)
3. Build repository composable (`frontend/src/composables/useRepository.ts`)
4. Configure Vite PWA plugin with Workbox
5. Build sync composable (`frontend/src/composables/useSync.ts`)
6. Add PWA manifest and icons

**Dependencies:**
- Phase 5 (needs full API to replicate locally)

**Deliverable:** App works offline, syncs when connection restored

---

### Phase 7: Search
**What:** Full-text search across all fields

**Build order:**
1. Add search endpoint (`backend/src/routes/search.ts`) with D1 FTS or LIKE queries
2. Build frontend search page
3. Optimize IndexedDB queries for offline search

**Dependencies:**
- Phase 6 (needs offline capability for consistent UX)

**Deliverable:** Users can search items/containers/locations, online and offline

---

## Patterns to Follow

### 1. Thin Routes, Fat Services

**Good:**
```typescript
// routes/containers.ts
app.get('/api/containers/:id', authMiddleware, async (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')

  const container = await containerService.findById(id, userId, c.env.DB)
  if (!container) return c.json({ error: 'Not found' }, 404)

  return c.json(container)
})
```

**Bad:**
```typescript
// routes/containers.ts (DON'T DO THIS)
app.get('/api/containers/:id', async (c) => {
  const id = c.req.param('id')
  const session = await c.env.KV.get(`session:${getCookie(c, 'session')}`)
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const result = await c.env.DB.prepare('SELECT * FROM containers WHERE id = ? AND user_id = ?')
    .bind(id, JSON.parse(session).userId)
    .first()

  // ... more logic
})
```

**Why:** Route handlers should orchestrate, not implement. Business logic in services for testability and reuse.

---

### 2. Repository Pattern for Offline-First

**Good:**
```typescript
// composables/useLocations.ts
export function useLocations() {
  const repository = useRepository<Location>('locations')

  const locations = ref<Location[]>([])

  async function load() {
    locations.value = await repository.fetchAll()
  }

  async function create(data: Partial<Location>) {
    const created = await repository.create(data)
    locations.value.push(created)
  }

  return { locations, load, create }
}
```

**Bad:**
```typescript
// composables/useLocations.ts (DON'T DO THIS)
export function useLocations() {
  const locations = ref<Location[]>([])

  async function load() {
    if (navigator.onLine) {
      locations.value = await api.get('/api/locations')
    } else {
      locations.value = await db.locations.toArray()
    }
  }

  // Repeated online/offline logic everywhere
}
```

**Why:** Centralize data access logic. DRY, testable, consistent offline behavior.

---

### 3. Shared Types for E2E Safety

**Good:**
```typescript
// shared/types/api.ts
export interface CreateContainerRequest {
  locationId: string
  name: string
  description?: string
  colorLabel?: string
}

export interface ContainerResponse {
  id: string
  locationId: string
  name: string
  description: string | null
  photoKey: string | null
  colorLabel: string | null
  createdAt: string
}

// Frontend
const container: ContainerResponse = await api.post<ContainerResponse>(
  '/api/containers',
  body satisfies CreateContainerRequest
)

// Backend
app.post('/api/containers', async (c) => {
  const body: CreateContainerRequest = await c.req.json()
  // TypeScript ensures body matches expected shape
})
```

**Why:** Compile-time safety. Refactoring API contracts updates both frontend and backend.

---

### 4. VueUse Composable Patterns

**Follow VueUse conventions:**
- Start names with `use`
- Accept `MaybeRef` arguments for flexibility
- Return reactive refs/computed
- Clean up side effects in `onUnmounted`

```typescript
import { toValue, type MaybeRef } from 'vue'

export function useContainer(id: MaybeRef<string>) {
  const container = ref<Container | null>(null)
  const loading = ref(false)
  const error = ref<Error | null>(null)

  async function load() {
    loading.value = true
    error.value = null

    try {
      const resolvedId = toValue(id) // Unwrap ref or getter
      container.value = await repository.findById(resolvedId)
    } catch (err) {
      error.value = err as Error
    } finally {
      loading.value = false
    }
  }

  // Auto-load when id changes
  watch(() => toValue(id), load, { immediate: true })

  return { container, loading, error, reload: load }
}
```

---

### 5. ofetch Interceptor for Auth

**Centralize auth header injection:**

```typescript
// services/api.ts
import { ofetch } from 'ofetch'

export const api = ofetch.create({
  baseURL: '/api',

  async onRequest({ options }) {
    const userStore = useUserStore()
    if (userStore.session?.token) {
      options.headers = {
        ...options.headers,
        Authorization: `Bearer ${userStore.session.token}`
      }
    }
  },

  async onResponseError({ response }) {
    if (response.status === 401) {
      const userStore = useUserStore()
      userStore.logout()
      router.push('/login')
    }
  }
})
```

**Why:** DRY, automatic auth, centralized error handling.

---

## Anti-Patterns to Avoid

### 1. Direct IndexedDB Access in Components

**Bad:**
```vue
<script setup>
import { db } from '@/services/db'

async function loadItems() {
  items.value = await db.items.toArray() // Direct DB access
}
</script>
```

**Why bad:** Couples component to IndexedDB. Hard to swap data layer. No offline/online abstraction.

**Instead:** Use repository composable.

---

### 2. Accessing Bindings Outside Route Handlers

**Bad:**
```typescript
// services/db.ts (module-level)
import type { Bindings } from '../bindings'

// This won't work - bindings only available in request context
const db = getDb(env.DB) // env is not defined here
```

**Why bad:** Workers are stateless. Bindings passed per-request via context.

**Instead:**
```typescript
// services/db.ts
export function getDb(d1: D1Database) {
  return drizzle(d1, { schema })
}

// routes/containers.ts
app.get('/api/containers', async (c) => {
  const db = getDb(c.env.DB) // Pass binding per-request
})
```

---

### 3. Large Monolithic Route Files

**Bad:**
```typescript
// routes/api.ts (1000 lines)
app.get('/api/locations', ...)
app.post('/api/locations', ...)
app.get('/api/containers', ...)
app.post('/api/containers', ...)
app.get('/api/items', ...)
// ... 50 more routes
```

**Why bad:** Violates 300-line constraint. Hard to navigate. Merge conflicts.

**Instead:** One file per resource (locations.ts, containers.ts, items.ts).

---

### 4. Not Handling Offline State

**Bad:**
```typescript
// composables/useLocations.ts
async function create(data: Partial<Location>) {
  return await api.post('/api/locations', data) // Fails offline
}
```

**Why bad:** PWA requirement. Must work offline.

**Instead:** Use repository pattern with local-first persistence.

---

### 5. Storing Secrets in wrangler.jsonc

**Bad:**
```jsonc
{
  "vars": {
    "GOOGLE_CLIENT_SECRET": "GOCSPX-xxxxxxxxxxxxxxxxxxxxxxxxx" // DON'T DO THIS
  }
}
```

**Why bad:** wrangler.jsonc committed to git. Secrets exposed.

**Instead:** Use `wrangler secret put`:
```bash
echo "GOCSPX-xxxxxxxxxxxxxxxxxxxxxxxxx" | wrangler secret put GOOGLE_CLIENT_SECRET
```

---

## Scalability Considerations

| Concern | At 100 users | At 10K users | At 1M users |
|---------|--------------|--------------|-------------|
| **D1 Database** | Single database, no indexes needed beyond PK | Add indexes on `userId`, `locationId`, `containerId` for faster queries | Consider read replicas (when D1 supports), query optimization |
| **R2 Storage** | Store all images in single bucket with user ID prefix | Same (R2 scales horizontally) | Consider CDN in front of R2 for faster global delivery |
| **KV Sessions** | Sessions in single namespace | Same (KV auto-scales) | Consider session expiration cleanup job, or move to Durable Objects |
| **API Rate Limits** | No rate limiting needed | Add rate limiting middleware (10 req/sec per user) | Implement token bucket or sliding window, consider Durable Objects for counters |
| **Image Processing** | Upload full-size images | Add image resizing with Workers (sharp.wasm or Image Resizing API) | Generate thumbnails on upload, serve multiple sizes |
| **Search** | D1 FTS or LIKE queries | Add indexes, consider limiting search to recent items | Consider external search (Algolia, Typesense, or D1 FTS with pagination) |
| **Offline Sync** | Sync all data to IndexedDB | Sync recent items only (last 6 months) | Implement pagination, lazy load on demand |

---

## Testing Strategy

### Frontend Testing

| Type | Tool | What to Test |
|------|------|--------------|
| Unit | Vitest | Composables (useRepository, useAuth, useCamera) |
| Component | Vitest + Testing Library | Isolated components (CameraCapture, ContainerCard) |
| E2E | Playwright | Critical flows (login, capture, search) |

### Backend Testing

| Type | Tool | What to Test |
|------|------|--------------|
| Unit | Vitest | Services (db, storage, session) |
| Integration | Miniflare (local Workers runtime) | Routes with mock bindings |
| E2E | Playwright | Full API flows against local environment |

**Key principle:** Test repository pattern with mock IndexedDB. Test routes with mock bindings.

---

## Sources

**Cloudflare + Hono Architecture:**
- [Hono Cloudflare Workers Documentation](https://hono.dev/docs/getting-started/cloudflare-workers)
- [Cloudflare Vue Framework Guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/vue/)
- [Cloudflare D1 + Hono Example](https://developers.cloudflare.com/d1/examples/d1-and-hono/)
- [Full-Stack Development on Cloudflare Workers](https://blog.cloudflare.com/full-stack-development-on-cloudflare-workers/)
- [Advanced Monorepo Setups](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/)

**Monorepo + Shared Types:**
- [Vite Monorepo with Shared Types](https://medium.com/@hibamalhiss/ultimate-guide-how-to-set-up-a-frontend-monorepo-with-vite-pnpm-and-shared-ui-libraries-4081585c069e)
- [bhvr Template (Bun, Hono, Vite, React)](https://github.com/stevedylandev/bhvr)
- [Sharing Types Between Frontend and Backend](https://dev.to/lico/step-by-step-guide-sharing-types-and-values-between-react-esm-and-nestjs-cjs-in-a-pnpm-monorepo-2o2j)

**Vue State Management + Composables:**
- [Vue.js State Management Guide](https://vuejs.org/guide/scaling-up/state-management.html)
- [VueUse Composables Style Guide](https://alexop.dev/posts/vueuse_composables_style_guide/)
- [Good Practices for Vue Composables](https://dev.to/jacobandrewsky/good-practices-and-design-patterns-for-vue-composables-24lk)

**Drizzle ORM + D1:**
- [Drizzle ORM Cloudflare D1 Guide](https://orm.drizzle.team/docs/connect-cloudflare-d1)
- [Setting up D1 with Drizzle in Hono Worker](https://firdausng.com/posts/setup-d1-cloudflare-worker-with-drizzle)
- [D1 Migrations with Drizzle Discussion](https://github.com/drizzle-team/drizzle-orm/discussions/1388)

**R2 Image Upload:**
- [Hono File Upload Documentation](https://hono.dev/examples/file-upload)
- [R2 Multipart API for Workers](https://developers.cloudflare.com/r2/api/workers/workers-multipart-usage/)
- [Cloudflare R2 Pre-signed URL Uploads with Hono](https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono)

**Google OAuth + KV Sessions:**
- [Google OAuth with Cloudflare Workers](https://github.com/jazcarate/cloudflare-worker-google-oauth)
- [Cloudflare OAuth Provider Library](https://github.com/cloudflare/workers-oauth-provider)
- [OAuth2 and Cloudflare Workers](https://ryan-schachte.com/blog/oauth_cloudflare_workers/)

**PWA + Offline-First:**
- [Build Offline-First PWA with Vue 3 and Vite (2025)](https://medium.com/@Christopher_Tseng/build-a-blazing-fast-offline-first-pwa-with-vue-3-and-vite-in-2025-the-definitive-guide-5b4969bc7f96)
- [Vue 3 PWA with Workbox & IndexedDB](https://codezup.com/vue3-pwa-workbox-indexeddb-guide/)
- [Vue Mastery: Getting Started with PWAs and Vue 3](https://www.vuemastery.com/blog/getting-started-with-pwas-and-vue3/)

**ofetch API Client:**
- [ofetch GitHub Repository](https://github.com/unjs/ofetch)
- [VueUse useFetch Documentation](https://vueuse.org/core/usefetch/)
- [Reusable useFetch Client with TypeScript](https://medium.com/@olinoles/supercharge-vue-3-with-a-reusable-usefetch-client-with-typescript-7019a5a281fa)
