# Domain Pitfalls: Vue 3 PWA + Cloudflare Workers Inventory App

**Domain:** Storage/Inventory Management PWA
**Stack:** Vue 3, Vuetify, Hono, Cloudflare Workers, D1, R2
**Researched:** 2026-01-21
**Confidence:** HIGH (verified with official docs and recent community sources)

## Executive Summary

Building a Vue PWA on Cloudflare Workers with D1/R2 has 5 critical failure modes:
1. **D1 single-threaded bottleneck** - concurrent requests queue/fail
2. **Workers CPU limits** - image processing exceeds 30s easily
3. **Multi-tenant data leaks** - WHERE clause mistakes expose data
4. **iOS PWA friction** - 4-step manual install kills adoption
5. **R2 upload misconfigurations** - browser API incompatibilities in Workers

Most teams hit #1 and #3 in production. #2 and #5 block MVP launch if not addressed upfront.

---

## Critical Pitfalls

Mistakes that cause rewrites, data breaches, or production failures.

### Pitfall 1: D1 Single-Threaded Queuing Causes "Database Overloaded" Errors

**What goes wrong:**
D1 databases are single-threaded and process queries sequentially, one at a time. With 1ms average query time, you get ~1,000 queries/second. With 100ms average query time, you get only ~10 queries/second. Concurrent requests queue, and when the queue fills, D1 returns "database overloaded" errors.

**Why it happens:**
- D1 is built on SQLite, which only allows one write transaction at a time
- Developers assume cloud databases auto-scale like traditional managed databases
- N+1 query patterns multiply the problem (101 queries for 100 items)
- Multi-user inventory apps generate concurrent writes during normal usage

**Consequences:**
- Users see "database overloaded" errors during normal usage
- Search/filter operations timeout as queries pile up
- Cannot scale beyond ~10-50 concurrent users depending on query complexity
- No fix without architectural changes (multi-database sharding)

**Prevention:**
- **Query batching:** Use CTEs and JOINs instead of loops
- **Read replicas pattern:** Bind same D1 database multiple times for parallel reads
- **Eager loading:** Fix N+1 queries by fetching related data in single query
- **Query profiling:** Measure query duration in development - target <10ms per query
- **Connection management:** Workers can open up to 6 D1 connections per invocation

**Detection warning signs:**
- "Database overloaded" errors in production logs
- Queries taking >50ms in D1 analytics dashboard
- Multiple sequential queries in single request (N+1 pattern)
- User reports of "loading forever" during peak usage

**Phase mapping:**
- **Phase 1 (Data Model):** Design schema to minimize JOINs
- **Phase 2 (Search):** Must include query performance testing before deploying
- **Phase 3+ (Multi-user):** Load testing with concurrent users required

**Confidence:** HIGH - [Cloudflare D1 Limits](https://developers.cloudflare.com/d1/platform/limits/)

---

### Pitfall 2: Workers CPU Time Limits Killed by Image Processing

**What goes wrong:**
Workers have a 30-second CPU time limit (50ms on old Bundled plans). Image resizing, validation, or any synchronous processing easily exceeds this. When exceeded, the Worker terminates mid-request with "exceeded CPU" error - but this error often means you hit the 128MB memory limit, causing garbage collection to burn CPU.

**Why it happens:**
- Camera captures produce 3-10MB images that need validation
- Synchronous image processing libraries consume CPU time
- Memory limit (128MB) triggers aggressive GC that burns CPU quota
- Developers buffer entire images in memory instead of streaming

**Consequences:**
- Image uploads fail silently or with cryptic errors
- User frustration: "took photo but app says upload failed"
- Cannot process multiple images in single request
- AWS SDK v3 incompatibilities (requires DOMParser unavailable in Workers)

**Prevention:**
- **Direct browser-to-R2 uploads:** Use pre-signed URLs, upload from frontend
- **Stream, don't buffer:** Use TransformStream for any large data
- **Offload processing:** Do image resizing with Cloudflare Images (separate product)
- **Use aws4fetch:** Lightweight Workers-compatible library instead of AWS SDK v3
- **Monitor CPU:** Check Workers analytics for CPU time per request

**Detection warning signs:**
- "Worker exceeded CPU" errors (might actually be memory)
- Image uploads fail for files >2MB
- Request timeouts during upload processing
- Memory usage climbing near 128MB

**Phase mapping:**
- **Phase 1 (Camera Upload):** Must implement pre-signed URL pattern upfront
- **Phase 2:** Avoid any synchronous image processing in Workers

**Confidence:** HIGH - [Cloudflare Workers Limits](https://developers.cloudflare.com/workers/platform/limits/), [R2 Upload Best Practices](https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono)

---

### Pitfall 3: Multi-Tenant Data Leaks from Application-Layer Isolation

**What goes wrong:**
Relying solely on application-layer WHERE clauses (`WHERE user_id = ?`) for multi-tenant isolation is the #1 cause of data breaches. A single forgotten WHERE clause in a complex query exposes all users' data. This is especially dangerous in inventory apps where photos/descriptions may be sensitive.

**Why it happens:**
- Developers add user_id checks in 99% of queries, forget in 1%
- Complex queries (JOINs, subqueries, CTEs) obscure missing filters
- Code reuse without tenant context propagation
- Middleware adds user_id but one direct query bypasses it

**Consequences:**
- **Data breach:** User A sees User B's items, photos, containers
- **Regulatory violations:** GDPR/privacy law violations
- **Trust destruction:** Users abandon app immediately
- **No recovery:** Cannot "un-leak" data once exposed

**Prevention:**
- **Database-level enforcement:** Use RLS policies in D1 if supported (verify in current version)
- **Centralized query builder:** All queries go through single function that injects user_id
- **Automated testing:** Every query test must verify multi-tenant isolation
- **Code review checklist:** Explicitly verify WHERE user_id on every query
- **Consider schema-per-tenant:** D1 allows 50,000 databases per account for extreme isolation

**Detection warning signs:**
- Direct SQL queries bypassing helper functions
- Generic query utilities without tenant context
- Missing user_id in WHERE clauses during code review
- Test data showing cross-tenant results

**Phase mapping:**
- **Phase 1 (Data Model):** Establish tenant isolation pattern before any queries written
- **Phase 2+:** Every feature requires multi-tenant isolation test

**Confidence:** HIGH - [Tenant Isolation Patterns](https://propelius.ai/blogs/tenant-data-isolation-patterns-and-anti-patterns), [Multi-Tenant Architecture](https://medium.com/@niteshthakur498/designing-a-multi-tenant-saas-application-data-isolation-strategies-dea298a1309b)

---

### Pitfall 4: iOS Safari PWA Installation Friction Kills Adoption

**What goes wrong:**
Safari doesn't show automatic install prompts. Users must manually navigate Share > Add to Home Screen (4+ steps). iOS users don't know PWAs exist or how to install them. Result: <5% install rate on iOS vs ~30% on Android with automatic prompts.

**Why it happens:**
- Safari intentionally omits automatic install prompts
- "Add to Home Screen" buried in Share menu
- PWA only works in Safari browser, not Chrome/Firefox on iOS
- In-app browsers (Mail, Facebook) often lack the A2HS option

**Consequences:**
- iOS users (50%+ of US market) never install the app
- App stays in browser with limited functionality
- Push notifications impossible (require home screen install)
- Storage quota limited to 50MB cache, data deleted after 7 days of non-use
- Competitive disadvantage vs native apps

**Prevention:**
- **Prominent install instructions:** Show iOS-specific 4-step guide on first visit
- **Detect Safari:** Only show instructions when in Safari browser
- **Visual walkthrough:** Screenshots/animation showing Share > Add to Home Screen
- **Fallback UX:** Design app to work well in browser, not just installed
- **Android automatic prompt:** Use beforeinstallprompt event on Android

**Detection warning signs:**
- iOS users asking "how do I install this"
- High iOS bounce rate vs Android
- Browser usage stats show no home screen installs from iOS
- Support tickets about "app not saving data" (7-day eviction)

**Phase mapping:**
- **Phase 1 (PWA Setup):** Design installation UX for both platforms
- **Phase 2:** Monitor install rates by platform, iterate on messaging

**Confidence:** HIGH - [PWA iOS Limitations](https://brainhub.eu/library/pwa-on-ios), [PWA iOS Safari Support](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)

---

### Pitfall 5: Cloudflare Request Size Limits Block Large Image Uploads

**What goes wrong:**
Cloudflare has network-wide request body size limits: 512MB for Free/Pro/Business plans, 5GB for Enterprise. Camera photos from modern phones (3-10MB) work fine, but users trying to upload multiple images or high-res photos hit this wall. Additionally, Workers have a 1MB script size limit that bloats quickly with dependencies.

**Why it happens:**
- Developers assume "unlimited" cloud storage means unlimited upload size
- Plan limits not visible until production traffic hits them
- Users with high-end cameras generate >10MB images
- Batch upload features multiply file size

**Consequences:**
- 413 Request Entity Too Large errors on legitimate uploads
- Users blame the app, not their file size
- Cannot support professional inventory use cases (warehouse documentation)
- Workarounds (chunked upload) add significant complexity

**Prevention:**
- **Client-side validation:** Check file size before upload, show friendly error
- **Image compression:** Use browser Canvas API to downsize before upload
- **Chunked uploads:** Split large files into smaller pieces (complex)
- **Direct R2 uploads:** Pre-signed URLs let browser upload directly, bypassing Workers
- **Plan awareness:** Document limits in user-facing help

**Detection warning signs:**
- 413 errors in logs
- User complaints about upload failures
- Support tickets with "upload doesn't work" for large files
- Analytics showing upload abandonment

**Phase mapping:**
- **Phase 1 (Camera Upload):** Implement client-side compression and size limits
- **Phase 2:** Add batch upload with chunking if needed

**Confidence:** HIGH - [Cloudflare Workers Limits](https://developers.cloudflare.com/workers/platform/limits/), [R2 Limits](https://developers.cloudflare.com/r2/platform/limits/)

---

## Technical Debt Patterns

Mistakes that create maintainability problems or require refactoring later.

### Pattern 1: Vuetify Import Explosion Bloats Bundle Size

**What goes wrong:**
Vuetify has 60+ components. Default imports load entire library (~150-300KB unused JavaScript). Without tree-shaking, initial page load suffers, Core Web Vitals fail, and mobile users on slow connections abandon the app.

**Why it happens:**
- Vuetify 3 requires explicit component imports for tree-shaking
- Developers use convenient auto-imports during development
- Bundle size not monitored until production
- "It works on my laptop" syndrome masks slow mobile performance

**Prevention:**
- **Explicit imports:** Configure Vuetify with only needed components
- **Bundle analyzer:** Use rollup-plugin-visualizer to track size
- **Size budget:** Fail builds if bundle exceeds target (e.g., 200KB)
- **Lazy loading:** Code-split routes and heavy components
- **Regular audits:** Check bundle size after adding each Vuetify component

**Detection:**
- Initial bundle >500KB
- Lighthouse performance score <50
- Mobile users report slow loading
- Network tab shows large vendor chunk

**Phase:** All phases - establish pattern in Phase 1

**Confidence:** HIGH - [Vuetify Tree Shaking](https://moldstud.com/articles/p-key-strategies-for-reducing-your-vuetifyjs-bundle-size-for-optimal-production-performance)

---

### Pattern 2: Vue 3 Reactivity Misuse Breaks State

**What goes wrong:**
Using `reactive()` with primitives (strings, numbers) breaks reactivity. Using `ref()` with objects works but requires `.value` everywhere. Destructuring reactive objects loses reactivity. These mistakes cause "state updates but UI doesn't re-render" bugs.

**Why it happens:**
- Vue 3 Composition API has different primitives for different data types
- `reactive()` works only with objects/arrays/Maps/Sets
- Destructuring feels natural but breaks references
- Tutorials show both patterns without explaining tradeoffs

**Prevention:**
- **Rule:** `ref()` for primitives, `reactive()` for objects
- **Avoid destructuring:** Use `toRefs()` if you must destructure reactive objects
- **Linting:** Configure eslint-plugin-vue to catch reactivity mistakes
- **Testing:** Component tests should verify UI updates when state changes

**Detection:**
- UI doesn't update when data changes
- Console shows state changed but render didn't trigger
- `toRaw()` or `.value` scattered inconsistently

**Phase:** All phases - teach team in Phase 1

**Confidence:** HIGH - [Vue 3 Composition API Pitfalls](https://escuelavue.es/en/devtips/top-3-composition-api-pitfalls)

---

### Pattern 3: Service Worker Caching Prevents Updates in Development

**What goes wrong:**
Service workers cache assets aggressively. In development, code changes don't appear because cached version loads. Developers waste hours debugging "why isn't my change showing" only to discover it's a cache issue.

**Why it happens:**
- PWA plugin enables service workers by default in production builds
- Developers run production build locally to test PWA features
- Browser cache + service worker cache = double caching
- "Update on reload" not enabled in DevTools

**Prevention:**
- **Development:** Service workers only in production builds, not `npm run dev`
- **Testing PWA:** Use incognito mode for production build testing
- **DevTools settings:** Enable "Disable cache" and "Update on reload"
- **Clear cache script:** Add npm script to unregister service workers
- **Version manifest:** Use workbox to bust cache on new deployments

**Detection:**
- Changes don't appear after rebuild
- Old API responses persist after backend updates
- "Hard refresh" required to see changes

**Phase:** Phase 1 (PWA setup) - document workflow

**Confidence:** HIGH - [Vue 3 PWA Service Worker](https://dev.to/voodu/vue-3-pwa-service-worker-12di)

---

### Pattern 4: Bun Dev Environment Mismatches Production Runtime

**What goes wrong:**
Bun uses JavaScriptCore (Safari engine), Cloudflare Workers use V8 (Chrome engine). Code works in Bun locally but fails in Workers production. Subtle API differences surface only after deployment.

**Why it happens:**
- Bun is fast, developers want to use it for local dev
- Runtime differences not immediately visible
- Bun supports APIs Workers don't (and vice versa)
- "Works on my machine" until production deployment

**Prevention:**
- **Use Bun as package manager only:** Install with Bun, run with Workers runtime
- **Wrangler dev:** Always test with `wrangler dev` before deploying
- **CI/CD validation:** Run tests in Workers environment, not Node/Bun
- **Miniflare:** Use Cloudflare's local Workers simulator
- **Compatibility dates:** Set explicit Workers compatibility date in wrangler.toml

**Detection:**
- Code works locally (Bun) but fails in Workers
- API compatibility errors after deployment
- Dependency compatibility warnings from Wrangler

**Phase:** Phase 1 - establish dev workflow

**Confidence:** MEDIUM - [Bun Cloudflare Compatibility](https://github.com/oven-sh/bun/discussions/14859), [Cloudflare Workers Hono](https://hono.dev/docs/getting-started/cloudflare-workers)

---

## Integration Gotchas

Problems at technology boundaries.

### Gotcha 1: Google OAuth in Workers Requires Manual JWT Implementation

**What goes wrong:**
Google's Node.js OAuth libraries don't work in Cloudflare Workers. Workers don't have Node APIs like `fs`, `crypto` (different from Web Crypto), or `buffer`. Developers expect to `npm install @google-cloud/auth` and have it work - it doesn't.

**Why it happens:**
- Workers run Web Standards APIs, not Node.js APIs
- Google libraries assume Node.js runtime
- Private key handling differs between Node crypto and Web Crypto API
- 1KB secret limit (needs 5KB for typical Google service account keys)

**Prevention:**
- **Manual OAuth flow:** Implement using Web Crypto API
- **Use cloudflare-workers-and-google-oauth:** Pre-built library for Workers
- **Increase secret limit:** Request 5KB secret size from Cloudflare support
- **KV storage:** Store tokens in KV for state management between requests
- **Cache tokens:** Don't fetch new token on every request, cache until expiry
- **Key rotation:** Handle Google's public key rotation for JWT verification

**Detection:**
- Import errors for Node.js modules
- "crypto.subtle not defined" errors
- Private key format incompatibilities
- 1KB secret size exceeded

**Phase:** Phase 1 (Auth) - critical path item

**Confidence:** HIGH - [Google OAuth Cloudflare Workers](https://ryan-schachte.com/blog/oauth_cloudflare_workers/), [Cloudflare Workers Google Auth](https://github.com/Schachte/cloudflare-google-auth)

---

### Gotcha 2: Camera API Requires HTTPS and getUserMedia Permissions

**What goes wrong:**
`navigator.mediaDevices.getUserMedia()` only works over HTTPS (not http://localhost in some browsers). Users must grant camera permission every time in some contexts. iOS Safari doesn't support MediaRecorder API, blocking video features.

**Why it happens:**
- Security requirement: camera access requires secure context
- Browser vendors restrict camera to prevent abuse
- iOS Safari lags behind Chrome/Firefox in API support
- Permission prompts differ by browser and OS

**Prevention:**
- **HTTPS everywhere:** Use HTTPS even in local dev (Vite supports this)
- **Graceful degradation:** Detect MediaRecorder support, fallback to photo-only
- **Permission handling:** Check permissions API before calling getUserMedia
- **iOS file input fallback:** Use `<input type="file" accept="image/*" capture>` on iOS
- **User education:** Explain why camera permission needed

**Detection:**
- getUserMedia fails with "NotAllowedError" or "SecurityError"
- Works on desktop Chrome, fails on mobile Safari
- Video recording works on Android, fails on iOS

**Phase:** Phase 1 (Camera) - test on all target platforms

**Confidence:** HIGH - [Camera API PWA](https://simicart.com/blog/pwa-camera-access/), [PWA Camera Capabilities](https://web.dev/learn/pwa/capabilities)

---

### Gotcha 3: D1 SQL Dialect Differences from PostgreSQL/MySQL

**What goes wrong:**
D1 uses SQLite syntax. Developers familiar with PostgreSQL or MySQL write queries that fail. Common issues: no `RETURNING *` after INSERT (use `RETURNING id`), different datetime handling, AUTOINCREMENT vs SERIAL.

**Why it happens:**
- SQLite syntax differs from PostgreSQL/MySQL
- Team experience biased toward other databases
- ORMs may generate incompatible queries
- Documentation examples use PostgreSQL syntax

**Prevention:**
- **SQLite reference:** Use SQLite documentation, not PostgreSQL docs
- **Schema validation:** Test schema creation in D1 before deploying
- **Query testing:** Run all queries in Wrangler dev environment
- **ORM compatibility:** Verify ORM supports SQLite (e.g., Drizzle ORM)
- **Datetime handling:** Use ISO 8601 strings or unix timestamps consistently

**Detection:**
- SQL syntax errors after copying from PostgreSQL examples
- RETURNING clause failures
- Date/time queries return unexpected results
- Foreign key constraints not enforced (SQLite requires PRAGMA foreign_keys=ON)

**Phase:** Phase 1 (Data Model)

**Confidence:** MEDIUM - [D1 Overview](https://developers.cloudflare.com/d1/)

---

### Gotcha 4: R2 CORS Must Be Configured for Browser Uploads

**What goes wrong:**
Direct browser-to-R2 uploads via pre-signed URLs fail with CORS errors unless R2 bucket has CORS rules configured. Error messages are cryptic and don't mention CORS explicitly.

**Why it happens:**
- R2 buckets don't have CORS enabled by default
- Browser enforces same-origin policy
- CORS rules JSON structure differs from UI representation
- Developers test with backend uploads (no CORS issue) then add frontend uploads

**Prevention:**
- **CORS configuration:** Set CORS rules on R2 bucket before implementing uploads
- **Correct JSON format:** Use Cloudflare HTTP API format, not S3 format
- **Test early:** Try browser upload in Phase 1, not Phase 3
- **Allow methods:** Include PUT for pre-signed URL uploads
- **Wildcard origins:** Use `*` for development, specific domains for production

**Detection:**
- Console errors: "CORS policy: No 'Access-Control-Allow-Origin' header"
- Upload works from backend (Hono), fails from frontend (Vue)
- Pre-flight OPTIONS requests failing

**Phase:** Phase 1 (Camera Upload)

**Confidence:** MEDIUM - [R2 Upload Configuration](https://developers.cloudflare.com/r2/objects/upload-objects/)

---

## Security Mistakes

Vulnerabilities and attack vectors.

### Mistake 1: Exposing R2 Pre-Signed URLs Without Validation

**What goes wrong:**
Pre-signed URLs allow direct upload to R2 without Workers auth. If you generate pre-signed URLs without validating user authentication, anonymous users can upload unlimited files to your R2 bucket, causing cost overruns and abuse.

**Why it happens:**
- Pre-signed URL generation happens in backend, feels "secure"
- Developers skip auth check before generating URL
- Example code doesn't show auth validation
- "It's just a temporary URL" reasoning

**Consequences:**
- Anonymous file uploads drain your budget
- Malware/illegal content uploaded to your bucket
- R2 storage costs explode
- Abuse vectors for spam, phishing

**Prevention:**
- **Authenticate first:** Verify user auth token before generating pre-signed URL
- **Rate limiting:** Limit pre-signed URLs per user per time period
- **File type validation:** Only generate URLs for allowed MIME types
- **Size limits:** Set maxBodySize in pre-signed URL params
- **Expiry:** Short TTL on pre-signed URLs (5-15 minutes)
- **Audit logging:** Log who requested which pre-signed URLs

**Detection:**
- Unexpected R2 storage growth
- Files in bucket not associated with user accounts
- R2 egress costs for files you didn't expect
- Abuse reports from Cloudflare

**Phase:** Phase 1 (Camera Upload) - critical for security

**Confidence:** HIGH - [R2 Pre-signed URL Security](https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono)

---

### Mistake 2: Storing User Data in KV Without Encryption

**What goes wrong:**
Cloudflare KV is not encrypted at rest by default (verify current status). Storing sensitive user data (auth tokens, personal info) in plain text exposes it to Cloudflare employees and potential breaches.

**Why it happens:**
- KV API is simple, developers store data directly
- Assumption that cloud storage = encrypted
- Auth token caching for performance
- No encryption examples in basic tutorials

**Prevention:**
- **Verify encryption:** Check current Cloudflare KV encryption-at-rest status
- **Encrypt sensitive data:** Use Web Crypto API to encrypt before storing
- **Use Secrets:** Store API keys in Workers Secrets, not KV
- **Session tokens only:** Don't store OAuth refresh tokens in KV
- **TTL on everything:** Set expiration on all KV entries
- **Audit access:** Review what data actually needs to be in KV

**Detection:**
- KV inspector shows plain text auth tokens
- Security audit flags unencrypted PII storage
- Compliance review fails

**Phase:** Phase 1 (Auth) - security requirement

**Confidence:** MEDIUM - needs verification of current KV encryption status

---

### Mistake 3: SQL Injection via Unsanitized Search Queries

**What goes wrong:**
D1 uses SQL, which is vulnerable to SQL injection if user input isn't parameterized. Inventory app search features concatenate user search terms into SQL queries, allowing attackers to inject malicious SQL.

**Why it happens:**
- Dynamic search with multiple fields tempts string concatenation
- Template literals feel safe but aren't
- LIKE queries need wildcards, developers add them via concatenation
- ORMs not used, raw SQL written manually

**Consequences:**
- Data exfiltration: attacker dumps entire database
- Data deletion: DROP TABLE attacks
- Authentication bypass: login as any user
- Multi-tenant breach: access other users' data

**Prevention:**
- **Parameterized queries:** Always use `?` placeholders, never template literals
- **Query builder:** Use library like Drizzle ORM to prevent injection
- **Whitelist search fields:** Don't let users specify column names
- **Escape LIKE wildcards:** Sanitize `%` and `_` in user input for LIKE queries
- **Principle of least privilege:** D1 queries from limited-permission account

**Detection:**
- Manual code review finding template literal queries
- Security scanner flags SQL concatenation
- Unexpected SQL errors in logs (injection attempts)

**Phase:** Phase 1 (Data Model) - establish pattern before any queries

**Confidence:** HIGH - standard SQL injection vulnerability

---

## Domain-Specific Mistakes

Pitfalls unique to inventory/storage management apps.

### Mistake 1: No Hierarchical Location Support Kills Usability

**What goes wrong:**
Users think hierarchically: "In the garage, on the left shelf, in the red bin." Flat container structure forces artificial organization. Users abandon app because "it doesn't match how I organize things."

**Why it happens:**
- Schema design starts with simple "containers" table
- Hierarchies add complexity (recursive queries, tree structures)
- MVP mindset: "add it later"
- Later means full data migration

**Prevention:**
- **Design for hierarchy upfront:** Use adjacency list or nested set model
- **Flexible depth:** Support arbitrary nesting levels
- **Breadcrumb navigation:** Show full path (Home > Garage > Shelf A > Red Bin)
- **Move operations:** Allow re-parenting containers
- **SQLite recursive CTEs:** Use WITH RECURSIVE for tree queries

**Detection:**
- User feedback: "I need containers inside containers"
- Support tickets about organization structure
- Users creating "Garage - Shelf A - Bin 1" as single name (workaround)

**Phase:** Phase 1 (Data Model) - fix now or migrate later

**Confidence:** MEDIUM - domain expertise

---

### Mistake 2: Search Doesn't Handle Partial/Fuzzy Matches

**What goes wrong:**
Users search for "screw" but item name is "Phillips head screwdriver set." Exact match search returns nothing. User thinks item isn't in database, buys duplicate - the core problem your app prevents.

**Why it happens:**
- SQL WHERE name = 'screw' is simplest implementation
- Full-text search requires FTS5 extension configuration
- Fuzzy matching adds complexity
- Performance concerns with LIKE '%term%'

**Prevention:**
- **SQLite FTS5:** Use full-text search virtual tables
- **LIKE patterns:** Support prefix, suffix, contains matching
- **Case-insensitive:** Use COLLATE NOCASE or lowercase normalization
- **Multi-field search:** Search across name, description, tags simultaneously
- **Search ranking:** Order by relevance, not just alphabetically
- **Autocomplete:** Show suggestions as user types

**Detection:**
- Users complain "search doesn't work"
- Analytics show failed searches (no results returned)
- Users create duplicate items already in database

**Phase:** Phase 2 (Search) - core feature quality

**Confidence:** HIGH - common inventory app complaint

---

### Mistake 3: Image Thumbnails Not Generated, Loading Time Kills UX

**What goes wrong:**
Inventory list shows full-resolution 3MB images. Loading 50 items = 150MB download. Mobile users on LTE wait 30+ seconds for page load, abandon app.

**Why it happens:**
- Camera uploads store original images directly
- Thumbnail generation requires processing (violates Workers CPU limits)
- "We'll optimize later" mindset
- Cloudflare Images costs extra

**Prevention:**
- **Cloudflare Images:** Use image resizing product for dynamic thumbnails
- **Client-side resize:** Generate thumbnail in browser before upload, store both
- **R2 + Image Resizing:** Combine R2 storage with on-the-fly resizing
- **Lazy loading:** Load images only when scrolled into view
- **Responsive images:** Use srcset with multiple sizes
- **WebP format:** Smaller file size than JPEG

**Detection:**
- Page load >10 seconds on mobile
- Network tab shows multi-MB image downloads
- User complaints about "slow app"
- High bounce rate on inventory list pages

**Phase:** Phase 1 (Camera Upload) - prevent problem, not fix later

**Confidence:** HIGH - [R2 Image Optimization](https://developers.cloudflare.com/reference-architecture/diagrams/content-delivery/optimizing-image-delivery-with-cloudflare-image-resizing-and-r2/)

---

### Mistake 4: No Bulk Operations Forces Tedious One-by-One Editing

**What goes wrong:**
User moves 50 items from "Storage Unit A" to "Storage Unit B." App requires 50 individual edits. User spends 30 minutes on task that should take 30 seconds. Frustration leads to abandonment.

**Why it happens:**
- CRUD forms designed for single-item operations
- Bulk operations add UI complexity
- Backend assumes one item per request
- MVP scope creep avoidance

**Prevention:**
- **Multi-select UI:** Checkboxes + bulk action menu
- **Batch API:** Endpoint accepts array of IDs for bulk update
- **Transactions:** Use D1 transactions to update multiple items atomically
- **Progress feedback:** Show "Updated 23 of 50 items..." during bulk operation
- **Undo support:** Allow reverting bulk operations
- **Common actions:** Move, delete, tag, export in bulk

**Detection:**
- User requests: "Can I select multiple items?"
- Support tickets about tedious workflows
- Low engagement with editing features
- Users export to CSV, edit, re-import (workaround)

**Phase:** Phase 2-3 - after basic CRUD established

**Confidence:** MEDIUM - UX best practice for inventory apps

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| **Phase 1: Auth** | Google OAuth library incompatibility | Use Web Crypto API implementation from start |
| **Phase 1: Data Model** | Forgot multi-tenant isolation | Establish query pattern with user_id before writing queries |
| **Phase 1: Data Model** | Flat container structure | Design hierarchical schema upfront, not as migration |
| **Phase 1: Camera Upload** | Workers CPU limit on processing | Use pre-signed URLs for direct browser-to-R2 upload |
| **Phase 1: Camera Upload** | Missing CORS on R2 bucket | Configure CORS before implementing frontend upload |
| **Phase 1: Camera Upload** | No thumbnail generation | Client-side resize or Cloudflare Images integration |
| **Phase 1: PWA Setup** | iOS install friction | Build install instructions into UI from day one |
| **Phase 2: Search** | D1 N+1 query performance | Profile queries early, target <10ms per query |
| **Phase 2: Search** | Exact match only search | Implement FTS5 or LIKE patterns upfront |
| **Phase 3: Multi-user** | D1 overloaded errors | Load test with concurrent users before launch |
| **Phase 3+: Scaling** | Request size limits on batch uploads | Document limits, implement chunking if needed |

---

## Sources

**Cloudflare Platform:**
- [Cloudflare Workers Limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare D1 Limits](https://developers.cloudflare.com/d1/platform/limits/)
- [Cloudflare R2 Limits](https://developers.cloudflare.com/r2/platform/limits/)
- [Cloudflare Workers Higher CPU Limits](https://developers.cloudflare.com/changelog/2025-03-25-higher-cpu-limits/)

**D1 Database:**
- [D1 Scaling Limitations](https://www.answeroverflow.com/m/1345869029906059305)
- [D1 2MB Row Limit Case Study](https://dev.to/morphinewan/when-cloudflare-d1s-2mb-limit-taught-me-a-hard-lesson-about-database-design-3edb)

**R2 Storage:**
- [R2 Pre-signed URL Uploads with Hono](https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono)
- [R2 Image Optimization](https://developers.cloudflare.com/reference-architecture/diagrams/content-delivery/optimizing-image-delivery-with-cloudflare-image-resizing-and-r2/)

**Vue & PWA:**
- [Vue 3 Composition API Pitfalls](https://escuelavue.es/en/devtips/top-3-composition-api-pitfalls)
- [Vue 3 Common Mistakes](https://dev.to/emperorbrains/vue-3-development-sins-top-10-mistakes-to-avoid-this-year-4dm4)
- [Vue 3 PWA Service Worker](https://dev.to/voodu/vue-3-pwa-service-worker-12di)
- [PWA iOS Limitations](https://brainhub.eu/library/pwa-on-ios)
- [PWA iOS Safari Support](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)
- [PWA Camera Access](https://simicart.com/blog/pwa-camera-access/)

**Vuetify:**
- [Vuetify Bundle Size Optimization](https://moldstud.com/articles/p-key-strategies-for-reducing-your-vuetifyjs-bundle-size-for-optimal-production-performance)

**Authentication:**
- [Google OAuth Cloudflare Workers](https://ryan-schachte.com/blog/oauth_cloudflare_workers/)
- [Cloudflare Workers Google Auth Example](https://github.com/Schachte/cloudflare-google-auth)

**Multi-Tenancy:**
- [Tenant Isolation Patterns](https://propelius.ai/blogs/tenant-data-isolation-patterns-and-anti-patterns)
- [Multi-Tenant SaaS Data Isolation](https://medium.com/@niteshthakur498/designing-a-multi-tenant-saas-application-data-isolation-strategies-dea298a1309b)

**Performance:**
- [N+1 Query Problem](https://dev.to/lovestaco/the-n1-query-problem-the-silent-performance-killer-2b1c)
- [PWA Offline Storage Quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

**Build & Deployment:**
- [Vite Bundle Optimization](https://medium.com/@contact.francescodone/vite-bundle-optimization-f200a8e475be)
- [Bun Cloudflare Workers Compatibility](https://github.com/oven-sh/bun/discussions/14859)
- [Hono Cloudflare Workers](https://hono.dev/docs/getting-started/cloudflare-workers)
