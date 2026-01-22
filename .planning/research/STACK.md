# Technology Stack

**Project:** StorageOrganizer - Storage Organization PWA
**Researched:** 2026-01-21
**Confidence:** HIGH (all recommendations verified with official docs and Context7)

## Core Technologies (User-Selected)

These are the committed stack choices. This research validates compatibility and provides configuration guidance.

| Technology | Version | Purpose | Validation |
|------------|---------|---------|------------|
| Vue 3 | 3.5+ | Frontend framework with Composition API | HIGH - Industry standard for PWAs, excellent TypeScript support |
| Vuetify | 3.x | Material Design component library | HIGH - Full Vue 3 Composition API support, v3 rewritten for performance |
| Vite | 6.x | Build tool and dev server | HIGH - Vite 6 released, supports Node 18/20/22+, fastest build tool |
| Pug | 3.x | Template language for Vue SFCs | HIGH - Native Vite/Vue 3 support, no plugin needed |
| Bun | latest | JavaScript runtime | MEDIUM - Cloudflare supports via BUN_VERSION env var |
| Hono | 4.x | Web framework for Cloudflare Workers | HIGH - Zero dependencies, designed for edge, Web Standard API |
| Cloudflare Workers | N/A | Serverless compute platform | HIGH - Edge deployment, global distribution |
| Cloudflare R2 | N/A | Object storage for images | HIGH - S3-compatible, free tier 10GB + unlimited bandwidth |
| Cloudflare D1 | N/A | SQLite-based edge database | HIGH - Fully supported by Drizzle ORM |
| ofetch | 1.5+ | HTTP client | HIGH - Better fetch API, works everywhere (node, browser, workers) |
| VueUse | 14.1+ | Vue composition utilities | HIGH - 200+ composables, requires Vue 3.5+ |

## Supporting Libraries

### Frontend - Core Dependencies

| Library | Version | Purpose | Why This One |
|---------|---------|---------|--------------|
| @vueuse/core | ^14.1.0 | Composition utilities | Collection of 200+ essential composables for Vue 3. useUserMedia for camera, useFileDialog for uploads, useDevicesList for device selection, useLocalStorage for persistence. Tree-shakeable, TypeScript-first. |
| vite-plugin-pwa | ^0.21+ | PWA capabilities (install only) | Zero-config PWA for Vite. Automates manifest + service worker generation. registerType: 'autoUpdate' for seamless updates. Requires Vite 5+ (compatible with Vite 6). |
| pug | ^3.0.0 | Template preprocessing | Native Vue 3 SFC support via lang="pug". No plugin needed for SFCs. Reduces HTML verbosity for terse code style. |

### Frontend - Development Tools

| Library | Version | Purpose | Why This One |
|---------|---------|---------|--------------|
| @vitejs/plugin-vue | ^5.x | Vue 3 SFC support in Vite | Official Vite plugin for Vue 3. Includes HMR, global component resolving, directives, slots. Required for Vue 3 development. |
| vite-plugin-vue-devtools | ^8.0+ | Vue DevTools integration | Latest v8.0.5 provides in-app Vue DevTools. Requires Vite 3.1+. Essential for debugging Composition API. |
| typescript | ^5.x | Type safety | Vue 3.5+ has improved TypeScript integration. Hono is fully typed. Drizzle provides end-to-end type safety. |
| @cloudflare/workers-types | latest | Cloudflare Workers type definitions | TypeScript support for Workers APIs. Use with wrangler types command for accuracy. Define bindings (R2, D1, KV) as generics on Hono instance. |

### Backend - Core Dependencies

| Library | Version | Purpose | Why This One |
|---------|---------|---------|--------------|
| hono | ^4.x | Web framework | Zero dependencies, 13KB, works on any runtime. Built on Web Standard API. Perfect for Cloudflare Workers. First-class TypeScript support. Rich middleware ecosystem. |
| @hono/zod-validator | ^0.7+ | Request validation | Official Hono middleware for Zod validation. Validates json, query, header, param, cookie. Type-safe, auto-completes validated data via c.req.valid(). |
| drizzle-orm | ^0.45+ | ORM for D1 | Headless TypeScript ORM. Full Cloudflare D1 + Workers support. Automatic migrations via drizzle-kit. Type-safe queries. Industry-leading performance. |
| drizzle-kit | ^0.30+ | Schema migrations | CLI companion for drizzle-orm. Auto-generates SQL migrations from TypeScript schema. Supports D1 HTTP API. Recent v1.0.0-beta.2 improved speed (10s → <1s introspection). |
| drizzle-zod | ^0.8+ | Schema validation | Generate Zod schemas from Drizzle tables. Runtime validation with createInsertSchema/createSelectSchema. Requires Zod 3.25.1+ for compatibility. |
| zod | ^3.25+ | Schema validation | TypeScript-first validation. Used by @hono/zod-validator and drizzle-zod. Ubiquitous in modern TypeScript stacks. |
| arctic | ^2.x | OAuth 2.0 client library | Lightweight OAuth clients for 50+ providers. Runtime-agnostic (works in Workers without polyfills). Supports Google OAuth with PKCE. Only authorization code flow. |

### Backend - Middleware & Utilities

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @hono/cors | latest | CORS handling | Enable cross-origin requests from PWA to API. Built-in Hono middleware. Configure origins, methods, credentials. |
| hono/jwt | built-in | JWT authentication | Built-in JWT middleware. Verify tokens with secret from c.env.JWT_SECRET. Supports HS256/384/512, RS256/384/512, ES256/384/512, EdDSA. Check Authorization header or cookie. |
| hono/bearer-auth | built-in | Bearer token auth | Built-in Bearer authentication. Verifies API tokens in Authorization header. Default prefix "Bearer". Custom verifyToken option. |

## Architecture Decisions

### Vite Configuration for Vue 3 + Vuetify + Pug + PWA

```javascript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import VueDevTools from 'vite-plugin-vue-devtools'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    vuetify({ autoImport: true }), // Auto-import Vuetify components
    VueDevTools(),
    VitePWA({
      registerType: 'autoUpdate', // Auto-update service worker
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}']
      },
      manifest: {
        name: 'StorageOrganizer',
        short_name: 'Storage',
        theme_color: '#1976D2',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' }
        ]
      }
    })
  ]
})
```

**Pug in Vue SFCs:** No plugin needed. Install `pug` as dev dependency, use `<template lang="pug">` in .vue files. Vue 3 + Vite natively support Pug in SFCs.

### Hono + Cloudflare Workers Setup

```typescript
// src/index.ts
import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { jwt } from 'hono/jwt'
import { cors } from 'hono/cors'
import { drizzle } from 'drizzle-orm/d1'
import * as schema from './schema'

type Bindings = {
  DB: D1Database
  IMAGES: R2Bucket
  JWT_SECRET: string
}

const app = new Hono<{ Bindings: Bindings }>()

// Middleware
app.use('/*', cors())
app.use('/api/*', (c, next) => {
  const jwtMiddleware = jwt({ secret: c.env.JWT_SECRET })
  return jwtMiddleware(c, next)
})

// Database connection
app.use('*', async (c, next) => {
  c.set('db', drizzle(c.env.DB, { schema }))
  await next()
})

export default app
```

**Key points:**
- Use `c.env` for environment variables (process.env not available in Workers)
- Define Bindings type for D1, R2, secrets
- Pass bindings as Hono generics for type safety
- Use wrangler types command to generate accurate runtime types

### Drizzle ORM + D1 Configuration

```typescript
// drizzle.config.ts
import type { Config } from 'drizzle-kit'

export default {
  schema: './src/schema.ts',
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

```typescript
// src/schema.ts
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { createInsertSchema, createSelectSchema } from 'drizzle-zod'

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  createdAt: integer('created_at', { mode: 'timestamp' })
})

// Generate Zod schemas for validation
export const insertUserSchema = createInsertSchema(users)
export const selectUserSchema = createSelectSchema(users)
```

**Workflow:**
1. Define schema in TypeScript
2. Run `drizzle-kit generate` to create SQL migrations
3. Run `drizzle-kit migrate` to apply to D1
4. Use drizzle-zod for runtime validation

### Google OAuth with Arctic

```typescript
// auth.ts
import { Google } from 'arctic'
import { generateState, generateCodeVerifier } from 'arctic'

export function initGoogle(clientId: string, clientSecret: string, redirectURI: string) {
  return new Google(clientId, clientSecret, redirectURI)
}

// Authorization URL with PKCE
export function createAuthURL(google: Google) {
  const state = generateState()
  const codeVerifier = generateCodeVerifier()
  const scopes = ['openid', 'profile', 'email']
  const url = google.createAuthorizationURL(state, codeVerifier, scopes)
  return { url, state, codeVerifier }
}

// Validate callback
export async function validateCallback(google: Google, code: string, codeVerifier: string) {
  const tokens = await google.validateAuthorizationCode(code, codeVerifier)
  return {
    accessToken: tokens.accessToken(),
    accessTokenExpiresAt: tokens.accessTokenExpiresAt()
  }
}
```

**Key points:**
- Use PKCE for security (code verifier)
- Store state + codeVerifier in session (D1 or KV)
- Request openid, profile, email scopes
- Set access_type: 'offline' for refresh tokens

### R2 Image Handling

**Direct upload via presigned URLs:**
```typescript
// Generate presigned URL for client-side upload
app.post('/api/images/presigned', async (c) => {
  const r2 = c.env.IMAGES
  const key = `${userId}/${Date.now()}-${filename}`
  const url = await r2.createPresignedUrl(key, { expiresIn: 3600 })
  return c.json({ url, key })
})
```

**Server-side upload:**
```typescript
app.post('/api/images', async (c) => {
  const formData = await c.req.formData()
  const file = formData.get('image') as File
  const key = `${userId}/${Date.now()}-${file.name}`
  await c.env.IMAGES.put(key, file.stream())
  return c.json({ key })
})
```

**Image transformation:**
- Use Cloudflare Image Resizing: `/cdn-cgi/image/width=800,quality=85/r2-url`
- Or Cloudflare Images product for advanced transformations
- Store only originals in R2, transform on-demand via URL

### VueUse Camera Composables

```typescript
// Camera capture component
import { useUserMedia, useDevicesList, useFileDialog } from '@vueuse/core'

// Camera access
const { stream, start, stop, enabled } = useUserMedia({
  constraints: { video: { facingMode: 'environment' } }
})

// Device selection (front/back camera)
const { videoInputs } = useDevicesList({
  requestPermissions: true
})

// Fallback file picker
const { open: openFilePicker, files } = useFileDialog({
  accept: 'image/*',
  multiple: false
})
```

**Key composables for PWA:**
- `useUserMedia` - Camera access via getUserMedia API
- `useDevicesList` - List cameras (front/back), request permissions
- `useFileDialog` - File picker fallback for devices without camera
- `useLocalStorage` - Persist user preferences
- `useNetworkStatus` - Detect online/offline (even though not full offline mode)

## Installation

### Frontend (Vue 3 PWA)

```bash
# Core
npm install vue@^3.5 vuetify@^3 vite@^6 @vueuse/core@^14

# API client
npm install ofetch@^1.5

# Dev dependencies
npm install -D @vitejs/plugin-vue vite-plugin-vuetify vite-plugin-pwa \
  vite-plugin-vue-devtools pug typescript @types/node
```

### Backend (Hono + Cloudflare Workers)

```bash
# Core
npm install hono@^4

# Database
npm install drizzle-orm@^0.45
npm install -D drizzle-kit@^0.30

# Validation
npm install zod@^3.25 drizzle-zod@^0.8 @hono/zod-validator@^0.7

# Auth
npm install arctic@^2

# Dev dependencies
npm install -D wrangler@^3 @cloudflare/workers-types typescript
```

## Wrangler Configuration

```toml
# wrangler.toml
name = "storageorganizer-api"
main = "src/index.ts"
compatibility_date = "2026-01-21"

[env.production]
[[env.production.d1_databases]]
binding = "DB"
database_name = "storageorganizer_prod"
database_id = "<production-db-id>"

[[env.production.r2_buckets]]
binding = "IMAGES"
bucket_name = "storageorganizer-images-prod"

[env.development]
[[env.development.d1_databases]]
binding = "DB"
database_name = "storageorganizer_dev"
database_id = "<dev-db-id>"

[[env.development.r2_buckets]]
binding = "IMAGES"
bucket_name = "storageorganizer-images-dev"
```

**Bun support:** Set environment variables in Cloudflare dashboard:
- `BUN_VERSION=1.1.33` (or latest)
- `SKIP_DEPENDENCY_INSTALL=true`
- Use `bun install` in build command

## Alternatives Considered

| Category | Recommended | Alternative | Why Not Alternative |
|----------|-------------|-------------|---------------------|
| ORM | Drizzle | Kysely | Kysely is query builder not ORM. Drizzle has auto-migrations, Zod integration, better DX for schema-first design. |
| OAuth | Arctic | Auth.js | Auth.js has larger bundle, more dependencies. Arctic is runtime-agnostic, lighter (perfect for edge). |
| Validation | Zod | Valibot, TypeBox | Zod is ecosystem standard. Drizzle-zod integration exists. @hono/zod-validator is official. Ubiquitous in 2025. |
| PWA Plugin | vite-plugin-pwa | Manual Workbox | Manual setup requires deep Workbox knowledge. vite-plugin-pwa is zero-config with Vite integration. |
| HTTP Client | ofetch | axios, ky | ofetch is lighter, built for modern runtimes. Auto JSON parsing. Works everywhere (node, browser, workers). From unjs. |
| Image Transform | Cloudflare Image Resizing | Sharp in Worker | Sharp won't work in Workers (no Node.js APIs). Cloudflare Image Resizing is edge-native, cacheable. |

## What NOT to Use

| Technology | Why Avoid | What to Use Instead |
|------------|-----------|---------------------|
| node-fetch, axios | Not optimized for edge runtimes, larger bundles | ofetch (modern, lighter, works everywhere) |
| Express.js, Fastify | Node.js-specific, won't work in Workers | Hono (Web Standard API, edge-native) |
| TypeORM, Prisma | Not designed for edge, require Node.js runtime | Drizzle ORM (edge-first, D1 support) |
| Vuex | Vue 2 pattern, Options API style | Pinia or plain Composition API (Vue 3 standard) |
| Quasar, Naive UI | Different ecosystem, less Material Design focus | Vuetify 3 (Material Design, Vue 3 Composition API) |
| Service Worker manual registration | Complex, error-prone, no HMR | vite-plugin-pwa (zero-config, Vite-integrated) |
| Passport.js | Node.js-specific middleware pattern | Arctic + custom middleware (edge-compatible) |
| Multer, Busboy | Node.js streams API, won't work in Workers | FormData API + R2 presigned URLs |
| dotenv | Node.js-specific, process.env not in Workers | Wrangler secrets + c.env in Hono |
| Node.js crypto | Not available in Workers | Web Crypto API (globalThis.crypto) |

## Version Update Strategy

**Check quarterly:**
- Vue 3 (watch for 3.6 + Vapor mode in 2025)
- Vite (rapid release cycle, usually stable)
- Hono (active development, frequent releases)
- Drizzle (v1.0 approaching, API stabilizing)
- VueUse (follows Vue version requirements)

**Update annually:**
- Vuetify (major versions less frequent)
- Cloudflare Workers SDK (Wrangler)
- Arctic (stable OAuth patterns)

**Use exact versions in production:**
- Lock versions with `package-lock.json` or `bun.lockb`
- Test thoroughly before updating Drizzle (migration tool changes)
- Watch Cloudflare compatibility_date for breaking changes

## Known Issues & Workarounds

### Issue: Bun in Cloudflare Workers
**Status:** Supported as of late 2025
**Setup:** Set BUN_VERSION env var, use SKIP_DEPENDENCY_INSTALL=true
**Caveat:** Still experimental, fallback to Node.js 20 if issues

### Issue: drizzle-zod compatibility
**Status:** Requires Zod 3.25.1+
**Fix:** Use drizzle-zod@^0.8.1 with zod@^3.25.1
**Watch:** Zod v4 support coming

### Issue: Vite 6 migration
**Status:** Stable as of Vite 6.0 release
**Breaking changes:** None for Vue 3 + Vuetify
**Required:** Node.js 18+ (no longer supports Node 16)

### Issue: VueUse 14 requires Vue 3.5+
**Status:** Vue 3.5 is stable
**Migration:** Ensure Vue 3.5+ before VueUse 14
**Benefit:** Improved TypeScript support in Vue 3.5

## Development Workflow

1. **Local development:**
   - Frontend: `npm run dev` (Vite dev server)
   - Backend: `wrangler dev` (local Workers runtime)
   - Database: `wrangler d1 execute <DB> --local --file=./migrations/0001.sql`

2. **Database migrations:**
   - Edit `src/schema.ts`
   - Run `drizzle-kit generate` (creates SQL migration)
   - Run `drizzle-kit migrate` (applies to D1)

3. **Testing:**
   - Use Vitest for unit tests (Vite-native)
   - Use @cloudflare/vitest-pool-workers for integration tests
   - Test in local wrangler before deploying

4. **Deployment:**
   - Frontend: Deploy to Cloudflare Pages (auto from git)
   - Backend: `wrangler deploy` (Workers + bindings)
   - Run migrations: `wrangler d1 migrations apply <DB>`

## Sources

### Official Documentation
- [Vue 3 Official Docs](https://vuejs.org/)
- [Vuetify 3 Documentation](https://vuetifyjs.com/)
- [Vite 6 Release Announcement](https://vite.dev/blog/announcing-vite6)
- [Hono - Cloudflare Workers Guide](https://hono.dev/docs/getting-started/cloudflare-workers)
- [Drizzle ORM - D1 Integration](https://orm.drizzle.team/docs/connect-cloudflare-d1)
- [Arctic OAuth Documentation](https://arcticjs.dev/)
- [VueUse Official Site](https://vueuse.org/)
- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [Cloudflare D1 Documentation](https://developers.cloudflare.com/d1/)
- [Cloudflare R2 Documentation](https://developers.cloudflare.com/r2/)

### Configuration Guides
- [Vite Plugin PWA Documentation](https://vite-pwa-org.netlify.app/)
- [Hono Middleware - Zod Validator](https://hono.dev/docs/guides/validation)
- [Hono Middleware - JWT Auth](https://hono.dev/docs/middleware/builtin/jwt)
- [Cloudflare Wrangler Configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [VueUse - useUserMedia](https://vueuse.org/core/useUserMedia/)
- [VueUse - useDevicesList](https://vueuse.org/core/usedeviceslist/)

### Web Search Results (Cross-Referenced)
- [Setting up Vue 3 with Vuetify](https://www.the-koi.com/projects/setting-up-vue-3-with-vuetify-icons-and-themes/)
- [Build Scalable Cloudflare Workers with Hono, D1, and KV](https://medium.com/@jleonro/build-scalable-cloudflare-workers-with-hono-d1-and-kv-a-complete-guide-to-serverless-apis-and-2c217a4a4afe)
- [Drizzle ORM Community Projects](https://developers.cloudflare.com/d1/reference/community-projects/)
- [Cloudflare R2 Image Hosting Guide (2025)](https://dev.to/leonwong282/the-complete-beginners-guide-to-cloudflare-r2-image-hosting-2025-2g4k)
- [Arctic Google OAuth Provider](https://arcticjs.dev/providers/google)
- [Building PWA with Vue 3 and Vite in 2025](https://medium.com/@Christopher_Tseng/build-a-blazing-fast-offline-first-pwa-with-vue-3-and-vite-in-2025-the-definitive-guide-5b4969bc7f96)
- [ofetch GitHub Repository](https://github.com/unjs/ofetch)
- [Wrangler 3 Release](https://blog.cloudflare.com/wrangler3/)

## Confidence Assessment

| Area | Confidence | Source Verification |
|------|------------|---------------------|
| Vue 3 + Vite + Vuetify | HIGH | Official docs, web search with 2025 tutorials |
| Hono + Cloudflare Workers | HIGH | Official Hono docs, Cloudflare docs |
| Drizzle + D1 | HIGH | Official Drizzle docs, Cloudflare D1 community projects |
| Arctic OAuth | HIGH | Official Arctic docs, Google provider examples |
| VueUse composables | HIGH | Official VueUse docs, verified useUserMedia/useDevicesList |
| R2 image handling | MEDIUM | Cloudflare docs confirm capabilities, implementation patterns from tutorials |
| Bun in Workers | MEDIUM | Recent Cloudflare support, less production usage, experimental |
| PWA configuration | HIGH | Official vite-plugin-pwa docs, 2025 tutorials |

**Overall stack confidence: HIGH** - All core technologies are production-ready, well-documented, and validated for the chosen use case. Only Bun support in Workers is experimental (fallback to Node.js 20 available).
