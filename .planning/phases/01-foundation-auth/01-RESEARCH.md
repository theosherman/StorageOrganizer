# Phase 1: Foundation & Auth - Research

**Researched:** 2026-01-21
**Domain:** Cloudflare Workers full-stack with Google OAuth
**Confidence:** MEDIUM

## Summary

Phase 1 establishes a full-stack Cloudflare Workers application with Google OAuth authentication, session management, and multi-tenant data isolation. The standard stack uses Vite 6 for the build system, Vue 3 + Vuetify 3 for the frontend, Hono for the backend framework, and Arctic for OAuth. Cloudflare's platform services (D1, KV, R2) handle data persistence with Drizzle ORM providing the database layer.

The critical architectural challenge is multi-tenant data isolation. Every database query must include tenant filtering to prevent data leaks. The research strongly recommends implementing a centralized query builder pattern to enforce this automatically rather than relying on developers to remember WHERE clauses in every query.

Google OAuth in Cloudflare Workers requires the PKCE flow with state validation for CSRF protection. Arctic library handles this cleanly without polyfills. Sessions use KV storage with httpOnly cookies and 30-day TTL that must be manually renewed on user activity.

**Primary recommendation:** Build tenant isolation into the database access layer from day one. Do not rely on application-level filtering in individual queries - centralize it.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Vite | 6.x | Build tool, dev server | Official Cloudflare integration, Workers runtime in dev |
| Vue 3 | 3.x | Frontend framework | Composition API, official Cloudflare template support |
| Vuetify 3 | 3.x | UI component library | Material Design, comprehensive component set |
| Hono | 4.x | Backend framework | Designed for Workers, minimal overhead, excellent DX |
| Arctic | 1.x | OAuth library | Zero dependencies, Workers-native, PKCE support |
| Drizzle ORM | 0.45.x | Database ORM | Full D1 support, TypeScript-first, migration tooling |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vite-plugin-vuetify | Latest | Vuetify auto-import | Always with Vuetify 3 + Vite |
| vue-pug-plugin | Latest | Pug template support | Always (per project requirements) |
| ofetch | Latest | Isomorphic HTTP client | Frontend API calls to backend |
| @vueuse/core | Latest | Vue composition utilities | Common reactive patterns |
| drizzle-kit | Latest | Schema migrations | D1 database schema management |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Arctic | Cloudflare OAuth Provider | Arctic is simpler for client-side OAuth, Cloudflare's is for building OAuth servers |
| Hono | Raw Service Worker API | Hono provides routing, middleware, type safety with minimal overhead |
| Drizzle | Raw D1 queries | Drizzle adds type safety, migrations, but is another dependency |
| Vuetify | Unstyled Vue components | Vuetify accelerates UI development but adds bundle size |

**Installation:**
```bash
# Core dependencies
npm install hono arctic drizzle-orm ofetch @vueuse/core vue vuetify

# Dev dependencies
npm install -D @vitejs/plugin-vue vite-plugin-vuetify vue-pug-plugin drizzle-kit wrangler

# Vuetify dependencies
npm install -D sass
```

## Architecture Patterns

### Recommended Project Structure
```
/
├── src/
│   ├── frontend/           # Vue 3 frontend
│   │   ├── components/     # Vue components (Pug templates)
│   │   ├── composables/    # Composition API composables
│   │   ├── pages/          # Page components
│   │   ├── router/         # Vue Router setup
│   │   └── main.ts         # Frontend entry point
│   ├── backend/            # Hono backend (Worker)
│   │   ├── routes/         # API routes
│   │   │   ├── auth.ts     # OAuth routes (/auth/google, /auth/callback)
│   │   │   └── api.ts      # Protected API routes
│   │   ├── middleware/     # Hono middleware
│   │   │   ├── session.ts  # Session validation
│   │   │   └── tenant.ts   # Tenant context injection
│   │   ├── db/             # Database layer
│   │   │   ├── schema.ts   # Drizzle schema definitions
│   │   │   └── queries.ts  # Centralized tenant-aware queries
│   │   └── index.ts        # Worker entry point
│   └── shared/             # Shared types/utilities
│       └── types.ts        # TypeScript interfaces
├── drizzle/                # Generated migrations
├── public/                 # Static assets
├── wrangler.toml           # Cloudflare Workers config
├── vite.config.ts          # Vite configuration
└── drizzle.config.ts       # Drizzle Kit configuration
```

### Pattern 1: Google OAuth with Arctic (PKCE Flow)

**What:** OAuth 2.0 authorization code flow with PKCE for browser-based clients
**When to use:** All Google OAuth authentication flows in Cloudflare Workers

**Example:**
```typescript
// Source: https://arcticjs.dev/guides/oauth2-pkce
import { Google, generateState, generateCodeVerifier } from 'arctic';

// Initialize provider
const google = new Google(
  env.GOOGLE_CLIENT_ID,
  env.GOOGLE_CLIENT_SECRET,
  'https://your-app.workers.dev/auth/callback'
);

// Route: /auth/google - Start OAuth flow
app.get('/auth/google', async (c) => {
  const state = generateState();
  const codeVerifier = generateCodeVerifier();

  // Store state and code verifier in cookies (10 min expiry)
  c.cookie('oauth_state', state, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: 600,
    path: '/'
  });
  c.cookie('oauth_code_verifier', codeVerifier, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: 600,
    path: '/'
  });

  const scopes = ['openid', 'profile', 'email'];
  const url = google.createAuthorizationURL(state, codeVerifier, scopes);

  return c.redirect(url.toString());
});

// Route: /auth/callback - Handle OAuth callback
app.get('/auth/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  const storedState = c.req.cookie('oauth_state');
  const codeVerifier = c.req.cookie('oauth_code_verifier');

  // Validate state (CSRF protection)
  if (!code || !state || !storedState || state !== storedState) {
    return c.text('Invalid request', 400);
  }

  try {
    // Exchange code for tokens
    const tokens = await google.validateAuthorizationCode(code, codeVerifier);
    const accessToken = tokens.accessToken();

    // Fetch user info from Google
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const googleUser = await response.json();

    // Create or update user in D1
    // Create session in KV
    // Set session cookie
    // Redirect to app

  } catch (e) {
    if (e instanceof OAuth2RequestError) {
      return c.text('Invalid authorization code', 400);
    }
    return c.text('Failed to verify code', 500);
  }
});
```

### Pattern 2: KV Session Management with TTL Renewal

**What:** Session storage in KV with httpOnly cookies and sliding expiration
**When to use:** All authenticated sessions requiring cross-device persistence

**Example:**
```typescript
// Session structure
interface Session {
  userId: string;
  email: string;
  createdAt: number;
  lastActivityAt: number;
}

// Create session
async function createSession(env: Env, userId: string, email: string): Promise<string> {
  const sessionId = crypto.randomUUID();
  const session: Session = {
    userId,
    email,
    createdAt: Date.now(),
    lastActivityAt: Date.now()
  };

  // Store in KV with 30-day TTL (2592000 seconds)
  await env.KV_SESSIONS.put(
    `session:${sessionId}`,
    JSON.stringify(session),
    { expirationTtl: 2592000 }
  );

  return sessionId;
}

// Validate and renew session
async function validateSession(env: Env, sessionId: string): Promise<Session | null> {
  const sessionData = await env.KV_SESSIONS.get(`session:${sessionId}`);
  if (!sessionData) return null;

  const session: Session = JSON.parse(sessionData);

  // Renew TTL on activity (requires re-write)
  session.lastActivityAt = Date.now();
  await env.KV_SESSIONS.put(
    `session:${sessionId}`,
    JSON.stringify(session),
    { expirationTtl: 2592000 }
  );

  return session;
}

// Session middleware
app.use('/api/*', async (c, next) => {
  const sessionId = c.req.cookie('session_id');
  if (!sessionId) {
    return c.text('Unauthorized', 401);
  }

  const session = await validateSession(c.env, sessionId);
  if (!session) {
    return c.text('Session expired', 401);
  }

  // Set session in context for downstream handlers
  c.set('session', session);
  c.set('userId', session.userId);

  await next();
});
```

### Pattern 3: Centralized Tenant-Aware Query Builder

**What:** Database access layer that automatically filters by tenant ID
**When to use:** Every database query (no exceptions)

**Example:**
```typescript
// Source: Tenant isolation best practices
// db/queries.ts
import { drizzle } from 'drizzle-orm/d1';
import { eq, and } from 'drizzle-orm';
import * as schema from './schema';

export class TenantDB {
  private db: ReturnType<typeof drizzle>;
  private tenantId: string;

  constructor(d1: D1Database, tenantId: string) {
    this.db = drizzle(d1);
    this.tenantId = tenantId;
  }

  // All queries automatically include tenant filter
  async getItems() {
    return this.db
      .select()
      .from(schema.items)
      .where(eq(schema.items.userId, this.tenantId))
      .all();
  }

  async getItem(itemId: string) {
    return this.db
      .select()
      .from(schema.items)
      .where(
        and(
          eq(schema.items.id, itemId),
          eq(schema.items.userId, this.tenantId)
        )
      )
      .get();
  }

  async createItem(data: InsertItem) {
    // Force tenant ID on insert
    return this.db
      .insert(schema.items)
      .values({ ...data, userId: this.tenantId })
      .returning()
      .get();
  }
}

// Middleware to inject tenant-aware DB
app.use('/api/*', async (c, next) => {
  const session = c.get('session'); // From session middleware
  const tenantDB = new TenantDB(c.env.DB, session.userId);
  c.set('db', tenantDB);
  await next();
});

// Usage in routes
app.get('/api/items', async (c) => {
  const db = c.get('db'); // Already tenant-scoped
  const items = await db.getItems(); // No need to filter by userId
  return c.json(items);
});
```

### Pattern 4: Drizzle Schema with Multi-Tenant Support

**What:** D1 table schemas with user ID for tenant isolation
**When to use:** All tables storing user-specific data

**Example:**
```typescript
// Source: https://orm.drizzle.team/docs/sql-schema-declaration
// db/schema.ts
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(), // UUID
  googleId: text('google_id').unique().notNull(),
  email: text('email').unique().notNull(),
  name: text('name'),
  pictureUrl: text('picture_url'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
});

export const items = sqliteTable('items', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id), // Tenant ID
  title: text('title').notNull(),
  description: text('description'),
  imageKey: text('image_key'), // R2 key
  organizationStatus: text('organization_status').notNull().default('unorganized'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
});

// Index for tenant filtering performance
// Note: D1 automatically creates indexes on foreign keys
```

### Pattern 5: Vite Configuration for Cloudflare Workers

**What:** Vite setup with Cloudflare plugin for full-stack development
**When to use:** Project setup and build configuration

**Example:**
```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';
import vuePugPlugin from 'vue-pug-plugin';

export default defineConfig({
  plugins: [
    vue({
      template: {
        preprocessOptions: {
          plugins: [vuePugPlugin]
        }
      }
    }),
    vuetify({ autoImport: true })
  ],
  build: {
    rollupOptions: {
      // Separate frontend and backend builds if needed
      input: {
        main: './src/frontend/main.ts'
      }
    }
  }
});
```

### Anti-Patterns to Avoid

- **Direct D1 queries without tenant filter:** Every query touching user data MUST filter by userId. Missing this causes data leaks.
- **Client-side session storage:** Sessions must be httpOnly cookies + KV server-side storage. LocalStorage is vulnerable to XSS.
- **Forgetting to renew KV TTL:** KV doesn't auto-renew on read. You must `.put()` again to extend expiration.
- **Skipping state validation in OAuth:** State parameter prevents CSRF attacks. Always validate state matches stored value.
- **Storing secrets in wrangler.toml:** Use `.dev.vars` locally and `wrangler secret put` for production. Never commit secrets.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| OAuth 2.0 flow | Custom Google OAuth implementation | Arctic library | Handles PKCE, state, token refresh, error cases correctly |
| Session management | Custom cookie + expiry logic | KV with TTL + validated patterns | Edge cases: concurrent requests, TTL renewal, invalidation |
| Database migrations | Manual SQL files | Drizzle Kit | Type-safe migrations, rollback, schema introspection |
| CORS handling | Manual header setting | Hono CORS middleware | Preflight requests, credential handling, security headers |
| HTTP client | Raw fetch wrapper | ofetch | Retry logic, timeout, error handling, type safety |
| UI components | Custom Material Design | Vuetify 3 | Accessibility, theming, responsive design, comprehensive set |

**Key insight:** OAuth and session management have critical security edge cases (CSRF, timing attacks, session fixation). Libraries like Arctic and established KV patterns have solved these. Custom implementations almost always miss something.

## Common Pitfalls

### Pitfall 1: Multi-Tenant Data Leaks

**What goes wrong:** A query forgets the `WHERE userId = ?` clause and returns data across all users.

**Why it happens:** In shared database multi-tenancy, every single query must filter by tenant. Developers forget, especially in complex joins or subqueries.

**How to avoid:**
- Implement centralized query builder (TenantDB class) that always includes tenant filter
- NEVER write raw queries or use ORM directly in routes
- Code review checklist: "Does this query filter by userId?"
- Consider adding a middleware that logs all D1 queries in dev to spot missing filters

**Warning signs:**
- Finding other users' data in responses during testing
- Queries that don't reference the user/tenant in WHERE clause
- Direct use of `db.select()` instead of `tenantDB.getItems()`

### Pitfall 2: KV Session Expiration Without Renewal

**What goes wrong:** User sessions expire after 30 days even if user is active daily, forcing re-authentication.

**Why it happens:** KV TTL doesn't auto-renew on read. The initial `.put()` sets a fixed expiration time.

**How to avoid:**
- On every session validation (every request), call `.put()` again with fresh TTL
- Consider "activity threshold" (only renew if >1 day since last renewal) to reduce KV writes
- Document that KV has write cost: each renewal = 1 write operation

**Warning signs:**
- Users complaining about forced logout after exactly 30 days
- Session validation only reads from KV without updating
- No `lastActivityAt` field in session data

### Pitfall 3: Google OAuth State CSRF Vulnerability

**What goes wrong:** Attacker tricks user into completing OAuth flow with attacker's account, linking attacker's Google account to victim's session.

**Why it happens:** Missing or incorrect state parameter validation in callback handler.

**How to avoid:**
- Generate cryptographically random state with `generateState()` from Arctic
- Store state in httpOnly cookie before redirect
- In callback, verify `c.req.query('state') === c.req.cookie('oauth_state')`
- Delete state cookie after validation (one-time use)
- Set short expiry (10 min) on state cookie

**Warning signs:**
- Callback handler doesn't check state parameter
- State stored in localStorage instead of httpOnly cookie
- Same state reused across multiple OAuth attempts

### Pitfall 4: Cloudflare Bindings Not Typed

**What goes wrong:** TypeScript doesn't catch errors when accessing `c.env.DB` or `c.env.KV_SESSIONS`, leading to runtime crashes.

**Why it happens:** Bindings are runtime values injected by Cloudflare. TypeScript doesn't know about them without explicit typing.

**How to avoid:**
```typescript
// Define bindings type
type Bindings = {
  DB: D1Database;
  KV_SESSIONS: KVNamespace;
  R2_IMAGES: R2Bucket;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
};

// Pass to Hono
const app = new Hono<{ Bindings: Bindings }>();

// Now c.env.DB is typed
```

**Warning signs:**
- `c.env.SOMETHING` shows `any` type in editor
- Runtime errors like "DB is undefined"
- No autocomplete when accessing bindings

### Pitfall 5: Vite Environment Variables in Workers

**What goes wrong:** Using `import.meta.env.VITE_API_KEY` in Worker code exposes secrets in client bundle or doesn't work at runtime.

**Why it happens:** Vite's `import.meta.env` is for frontend code. Worker bindings use `c.env`.

**How to avoid:**
- Frontend env vars: Use Vite's `import.meta.env.VITE_*` (non-secret, build-time)
- Worker env vars: Use Cloudflare bindings via `c.env.*` (can be secret, runtime)
- Secrets: Use `.dev.vars` locally, `wrangler secret put` for production
- Never use `process.env` in Workers (not available)

**Warning signs:**
- Worker code accessing `import.meta.env`
- Secrets visible in wrangler.toml
- Different behavior between `wrangler dev` and production

### Pitfall 6: D1 Migrations in Wrong Environment

**What goes wrong:** Running `wrangler d1 migrations apply` without `--local` modifies production database during development.

**Why it happens:** Default behavior runs against remote database. Flag is required for local.

**How to avoid:**
- Always use `wrangler d1 migrations apply DB --local` in development
- Document in README which commands need `--local`
- Consider npm scripts: `"migrate:local": "wrangler d1 migrations apply DB --local"`
- Use separate D1 databases for staging/production, never share

**Warning signs:**
- Being prompted for OAuth during local migration
- Changes appearing in production before deploy
- No `.wrangler/state/` directory with local database

## Code Examples

Verified patterns from official sources:

### Hono Route with Session + Tenant Context

```typescript
// Source: https://hono.dev/docs/guides/middleware
import { Hono } from 'hono';

type Variables = {
  session: Session;
  userId: string;
  db: TenantDB;
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Session middleware (runs first)
app.use('/api/*', async (c, next) => {
  const sessionId = c.req.cookie('session_id');
  if (!sessionId) return c.text('Unauthorized', 401);

  const session = await validateSession(c.env, sessionId);
  if (!session) return c.text('Session expired', 401);

  c.set('session', session);
  c.set('userId', session.userId);
  await next();
});

// Tenant DB middleware (runs second, depends on session)
app.use('/api/*', async (c, next) => {
  const userId = c.get('userId');
  const tenantDB = new TenantDB(c.env.DB, userId);
  c.set('db', tenantDB);
  await next();
});

// Protected route (has session + tenant DB)
app.get('/api/items', async (c) => {
  const db = c.get('db'); // Typed and tenant-scoped
  const items = await db.getItems();
  return c.json(items);
});
```

### Drizzle Migration Workflow

```typescript
// Source: https://orm.drizzle.team/docs/connect-cloudflare-d1

// 1. Update schema in db/schema.ts
export const items = sqliteTable('items', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  title: text('title').notNull()
});

// 2. Generate migration
// Terminal: npx drizzle-kit generate

// 3. Apply migration locally
// Terminal: wrangler d1 migrations apply DB --local

// 4. Apply migration to production
// Terminal: wrangler d1 migrations apply DB --remote

// 5. Use in code
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './db/schema';

const db = drizzle(c.env.DB);
const result = await db.select().from(schema.items).all();
```

### Vuetify 3 Setup with Pug

```vue
<!-- Source: https://vuetifyjs.com/en/getting-started/installation/ -->
<template lang="pug">
v-app
  v-app-bar(color="primary" dark)
    v-app-bar-title StorageOrganizer
    v-spacer
    v-btn(@click="signOut") Sign Out

  v-main
    v-container
      router-view
</template>

<script setup lang="ts">
import { ref } from 'vue';

const signOut = async () => {
  await fetch('/auth/signout', { method: 'POST' });
  window.location.href = '/';
};
</script>
```

### ofetch API Client (Frontend)

```typescript
// Source: Frontend calling Worker backend
import { ofetch } from 'ofetch';

// Create typed client
const api = ofetch.create({
  baseURL: '/api',
  credentials: 'include', // Send cookies
  onResponseError({ response }) {
    if (response.status === 401) {
      // Redirect to login
      window.location.href = '/auth/google';
    }
  }
});

// Usage
const items = await api('/items'); // GET /api/items
const newItem = await api('/items', {
  method: 'POST',
  body: { title: 'New Item' }
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Node.js OAuth libs | Arctic (Fetch-based) | 2024 | No polyfills needed for Workers |
| Webpack | Vite 6+ | 2023-2024 | Faster builds, ESM-native, Workers runtime in dev |
| Vue CLI | Vite with Cloudflare plugin | 2024 | Official integration, bindings in dev server |
| Manual SQL migrations | Drizzle Kit | 2023-2024 | Type-safe migrations, introspection |
| App-level WHERE clauses | Row-Level Security (PostgreSQL) | Ongoing | D1 (SQLite) doesn't support RLS, must use app-level |
| Service Worker syntax | Hono framework | 2022-2024 | Developer experience, routing, middleware |

**Deprecated/outdated:**
- **Lucia Auth v2:** Project archived in 2024. Arctic is the spiritual successor for OAuth clients.
- **Node.js-only OAuth libraries:** Workers runtime requires Fetch API-based libraries (Arctic, not Passport).
- **wrangler.toml secrets:** Use `.dev.vars` for local, `wrangler secret put` for production (changed ~2023).

## Open Questions

Things that couldn't be fully resolved:

1. **Row-Level Security in D1**
   - What we know: D1 is SQLite-based, SQLite doesn't support RLS
   - What's unclear: Whether Cloudflare plans to add RLS to D1 (no official roadmap found)
   - Recommendation: Proceed with centralized query builder pattern. If RLS becomes available, migrate later.

2. **KV Consistency for Session Renewal**
   - What we know: KV is eventually consistent, session renewal requires write on every request
   - What's unclear: Whether geographic proximity makes eventual consistency non-issue in practice
   - Recommendation: Test with users in different regions. May need "last renewed" timestamp to avoid redundant writes.

3. **Vite SSR with Cloudflare Workers**
   - What we know: Vite 6 + Cloudflare plugin supports full-stack apps, Vue guide exists
   - What's unclear: Whether SSR is needed/recommended for this app (project uses SPA approach)
   - Recommendation: Start with SPA (simpler). SSR not required for camera-first storage organizer.

4. **ofetch in Workers Runtime**
   - What we know: ofetch is isomorphic, one GitHub issue about Workers compatibility (2025)
   - What's unclear: Whether issue is resolved, whether native `fetch` is better
   - Recommendation: Use native `fetch` in Worker code. ofetch for frontend only.

## Sources

### Primary (HIGH confidence)
- [Arctic v3 Documentation](https://arcticjs.dev/) - OAuth library API and patterns
- [Arctic OAuth 2.0 Guide](https://arcticjs.dev/guides/oauth2) - OAuth flow implementation
- [Arctic Google Provider](https://arcticjs.dev/providers/google) - Google-specific setup
- [Hono Cloudflare Workers Guide](https://hono.dev/docs/getting-started/cloudflare-workers) - Framework setup
- [Drizzle ORM D1 Documentation](https://orm.drizzle.team/docs/connect-cloudflare-d1) - Database integration
- [Drizzle ORM Schema Declaration](https://orm.drizzle.team/docs/sql-schema-declaration) - Schema definition
- [Drizzle Indexes & Constraints](https://orm.drizzle.team/docs/indexes-constraints) - Unique constraints
- [Cloudflare Vite Plugin](https://developers.cloudflare.com/workers/vite-plugin/) - Build tool integration
- [Cloudflare Workers Environment Variables](https://developers.cloudflare.com/workers/configuration/environment-variables/) - Secrets management
- [Cloudflare Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) - Production secrets
- [Cloudflare D1 Migrations](https://developers.cloudflare.com/d1/reference/migrations/) - Database migrations
- [Cloudflare D1 Local Development](https://developers.cloudflare.com/d1/best-practices/local-development/) - Local workflow
- [Vuetify 3 Installation](https://vuetifyjs.com/en/getting-started/installation/) - UI framework setup

### Secondary (MEDIUM confidence)
- [Tenant Data Isolation Patterns](https://propelius.ai/blogs/tenant-data-isolation-patterns-and-anti-patterns) - Multi-tenant security patterns
- [Data Isolation and Sharding Architectures](https://medium.com/@justhamade/data-isolation-and-sharding-architectures-for-multi-tenant-systems-20584ae2bc31) - Multi-tenant database design
- [Cloudflare Workers KV Documentation](https://developers.cloudflare.com/kv/) - KV storage patterns
- [Cloudflare Monorepos Documentation](https://developers.cloudflare.com/pages/configuration/monorepos/) - Project structure
- [Hono Session Cookies Discussion](https://github.com/orgs/honojs/discussions/2434) - Session middleware patterns
- [Cloudflare Workers Bindings Guide](https://hono.dev/docs/getting-started/cloudflare-workers) - D1/KV/R2 setup
- [Cookie Security Best Practices](https://barrion.io/blog/cookie-security-best-practices) - httpOnly/Secure/SameSite
- [Cloudflare CORS Header Proxy](https://developers.cloudflare.com/workers/examples/cors-header-proxy/) - CORS handling
- [Hono Middleware Guide](https://hono.dev/docs/guides/middleware) - Authentication middleware
- [Better Auth Hono Integration](https://www.better-auth.com/docs/integrations/hono) - Session context patterns

### Tertiary (LOW confidence)
- [Cloudflare Workers Monorepo Template](https://github.com/husniadil/cloudflare-workers-monorepo-project-template) - Community monorepo structure
- [Vite Vuetify TypeScript Starter](https://github.com/logue/vite-vuetify-ts-starter) - Project template example
- [Pug with Vue 3 Guide](https://typescripter.space/questions/guide-on-building-a-vue3-component-with-typescript-pug-template-engine-and-composition-api) - Pug setup instructions
- [UnJS ofetch Package](https://unjs.io/packages/) - HTTP client library (compatibility with Workers unclear)

## Metadata

**Confidence breakdown:**
- Standard stack: MEDIUM - Arctic, Hono, Drizzle all officially support Workers, but versions are current as of search date (Jan 2026)
- Architecture: MEDIUM - Patterns verified with official docs, but monorepo structure based on community examples
- Pitfalls: HIGH - Multi-tenant data leaks, KV TTL, OAuth state validation are well-documented security issues

**Research date:** 2026-01-21
**Valid until:** ~2026-02-21 (30 days - stable technologies, but check for major version updates before implementation)
