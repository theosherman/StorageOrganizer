# StorageOrganizer

## What This Is

A PWA web app for organizing physical belongings into storage containers. Camera-first capture lets you quickly photograph items, then find them later via search before buying duplicates. Multi-user with Google Auth.

## Core Value

Find what you have before buying another one.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Google OAuth authentication with multi-account support
- [ ] Locations: user-owned, name + description
- [ ] Containers: name, description, location, photo, color label
- [ ] Items: title, description, images, tags
- [ ] Camera-first capture flow with preview list, inline title/container assignment
- [ ] Default container = last used container
- [ ] Default title = timestamp (treated as unorganized)
- [ ] Unorganized section: items without real title or container, containers without location
- [ ] Main page: search bar + big camera icon
- [ ] Search across titles, descriptions, tags, container names, location names
- [ ] User-created tags, searchable/filterable
- [ ] Dark/light mode toggle
- [ ] PWA installable (add to home screen)

### Out of Scope

- Offline mode / sync — complexity not worth it for v1
- Sharing between users — personal inventory only
- Barcode/QR scanning — manual entry sufficient
- Export/import — not needed initially

## Context

**Problem:** Stuff gets lost in storage bins, leading to duplicate purchases. Need low-friction capture so it actually gets used, and fast search to find things.

**Key UX insight:** Camera-first with lazy organization. Capture now, organize later. The "Unorganized" section is an inbox to process when convenient.

**Data hierarchy:**
- User → Locations (Attic, Garage, Under Bed)
- Location → Containers (Blue Bin #1, Cardboard Box)
- Container → Items (Screwdriver, Holiday Lights)

**Organization rules:**
- Item organized = has container + non-default title
- Container organized = has location
- Unorganized section surfaces both incomplete items AND orphan containers

## Constraints

- **Stack**: Vuetify + Vite, Bun + Hono, Cloudflare Workers, R2 (images), D1 (database)
- **Templates**: Pug instead of HTML
- **API**: ofetch for HTTP calls
- **Vue**: Composition API, leverage VueUse where helpful
- **Code style**: Terse, long lines (300 char max), files under 300 lines
- **PWA**: Install only, no offline complexity

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Timestamp as default title | Simple, recognizable as "needs attention" | — Pending |
| Camera-first main page | Low friction = actually used | — Pending |
| Unorganized as inbox | Deferred organization reduces capture friction | — Pending |
| No offline mode | Complexity not worth it, always-connected assumption | — Pending |

---
*Last updated: 2026-01-21 after initialization*
