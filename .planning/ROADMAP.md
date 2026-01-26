# Roadmap: StorageOrganizer

## Overview

StorageOrganizer delivers a camera-first PWA for organizing physical belongings into storage containers. The roadmap progresses from foundational auth and data models through photo capture and search, culminating in PWA installability and the signature "Unorganized inbox" feature that enables lazy organization. Each phase builds upon the previous, ensuring users can authenticate, organize hierarchically, capture items via camera, find what they need via search, install as PWA, and process unorganized items at their convenience.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation & Auth** - Project setup, Google OAuth, session persistence
- [x] **Phase 2: Data Model & CRUD** - Locations, containers, items with full CRUD operations
- [x] **Phase 3: Photo Capture** - Camera integration, R2 storage, multi-photo workflow
- [x] **Phase 4: Search & Discovery** - Search functionality, filtering, tagging system
- [ ] **Phase 5: PWA & Polish** - PWA installation, dark mode, mobile-first responsive design
- [ ] **Phase 6: Unorganized Inbox** - Inbox for incomplete items/containers with lazy organization flow

## Phase Details

### Phase 1: Foundation & Auth
**Goal**: Users can authenticate with Google and maintain persistent sessions across devices
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02
**Success Criteria** (what must be TRUE):
  1. User can sign in with Google OAuth and see their account info
  2. User session persists across browser refresh without re-authentication
  3. User can sign out and confirm session is terminated
  4. Multi-user support works with tenant isolation (different Google accounts see different data)
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Project setup (monorepo, Vite, wrangler, Drizzle schema)
- [x] 01-02-PLAN.md — Backend auth (Hono routes, Arctic OAuth, KV sessions, TenantDB)
- [x] 01-03-PLAN.md — Frontend auth (Vue app shell, login page, auth state, API client)

### Phase 2: Data Model & CRUD
**Goal**: Users can create and manage locations, containers, and items in a three-level hierarchy
**Depends on**: Phase 1
**Requirements**: LOC-01, LOC-02, LOC-03, LOC-04, CONT-01, CONT-02, CONT-03, CONT-04, CONT-05, ITEM-01, ITEM-02, ITEM-03, ITEM-04, ITEM-05
**Success Criteria** (what must be TRUE):
  1. User can create locations with name and description and view their list of locations
  2. User can edit location details and delete locations with confirmation
  3. User can create containers with name, description, photo, color label, and assign to location
  4. User can view containers within a location and edit container details
  5. User can delete containers with confirmation
  6. User can create items with title and description, assign to container, and view items within container
  7. User can edit item details and delete items with confirmation
  8. Hierarchical navigation works (location -> containers -> items)
**Plans**: 6 plans

Plans:
- [x] 02-01-PLAN.md — Database schema and TenantDB CRUD methods
- [x] 02-02-PLAN.md — Backend API routes with Zod validation
- [x] 02-03-PLAN.md — Frontend composables and dialog components
- [x] 02-04-PLAN.md — Location and container pages with navigation
- [x] 02-05-PLAN.md — Item CRUD UI with tag management
- [x] 02-06-PLAN.md — Human verification of complete flow

### Phase 3: Photo Capture
**Goal**: Users can capture items via camera-first flow with multi-photo support and preview list
**Depends on**: Phase 2
**Requirements**: PHOTO-01, PHOTO-02, PHOTO-03, PHOTO-04, PHOTO-05, PHOTO-06, PHOTO-07, PHOTO-08
**Success Criteria** (what must be TRUE):
  1. Main page displays prominent camera button that launches camera
  2. User can take photo using device camera and see preview before saving
  3. User can add multiple photos to an item via + button in preview list
  4. After capture, preview list shows photos with inline title field and container dropdown
  5. Container dropdown supports typing to create new container inline
  6. Default container is last-used container (if any) for quick capture
  7. Photos are stored and retrieved successfully (R2 integration working)
  8. User can complete capture flow and see items with photos in container view
**Plans**: 4 plans

Plans:
- [x] 03-01-PLAN.md — R2 backend infrastructure (direct upload via worker binding)
- [x] 03-02-PLAN.md — Camera and upload composables (useCamera, usePhotoUpload, useLastUsedContainer)
- [x] 03-03-PLAN.md — Camera UI components (CameraCapture, PhotoPreviewList, ContainerCombobox)
- [x] 03-04-PLAN.md — Capture flow page and navigation integration (with human verification)

### Phase 4: Search & Discovery
**Goal**: Users can search across all content and filter results by location, container, and tags
**Depends on**: Phase 3
**Requirements**: TAG-01, TAG-02, TAG-03, TAG-04, SRCH-01, SRCH-02, SRCH-03, SRCH-04, SRCH-05, SRCH-06, SRCH-07
**Success Criteria** (what must be TRUE):
  1. Main page search bar accepts text input and returns relevant results
  2. Search matches item titles, descriptions, tags, container names, and location names with partial matching (e.g., "screw" finds "screwdriver")
  3. User can create custom tags and assign multiple tags to items
  4. User can remove tags from items and tags remain personal to each user
  5. User can filter search results by location, container, and tag
  6. Search results display with clear indication of where items are located
  7. Empty search state and no-results state provide helpful guidance
**Plans**: 2 plans

Plans:
- [x] 04-01-PLAN.md — Backend search API (TenantDB.searchAll, GET /api/search endpoint)
- [x] 04-02-PLAN.md — Frontend search UI (useSearch composable, SearchBar, SearchPage, navigation)

### Phase 5: PWA & Polish
**Goal**: Users can install app as PWA and use mobile-first responsive design with dark mode
**Depends on**: Phase 4
**Requirements**: UI-01, UI-02, UI-03, UI-04
**Success Criteria** (what must be TRUE):
  1. App is installable as PWA on iOS and Android (add to home screen works)
  2. PWA installation prompts appear appropriately with clear instructions for iOS users
  3. App is fully responsive and usable on mobile devices (touch-friendly, proper sizing)
  4. Main page displays search bar and camera button prominently on mobile
  5. User can toggle between dark and light mode and preference persists across sessions
  6. Dark mode applies consistently across all views and components
**Plans**: TBD

Plans:
- [ ] TBD

### Phase 6: Unorganized Inbox
**Goal**: Users see incomplete items and containers in Unorganized section and can process them at their convenience
**Depends on**: Phase 5
**Requirements**: ITEM-06, CONT-06, PHOTO-09
**Success Criteria** (what must be TRUE):
  1. Items without container or with default timestamp title appear in Unorganized section
  2. Containers without location appear in Unorganized section
  3. Default title is timestamp and recognized by app as needing organization
  4. User can easily complete incomplete items from Unorganized section (add title, assign container)
  5. User can easily complete incomplete containers from Unorganized section (assign location)
  6. Unorganized section displays count and provides quick access from main navigation
  7. Items and containers disappear from Unorganized section once properly organized

**Plans**: TBD

Plans:
- [ ] TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Auth | 3/3 | Complete | 2026-01-22 |
| 2. Data Model & CRUD | 6/6 | Complete | 2026-01-22 |
| 3. Photo Capture | 4/4 | Complete | 2026-01-25 |
| 4. Search & Discovery | 2/2 | Complete | 2026-01-25 |
| 5. PWA & Polish | 0/TBD | Not started | - |
| 6. Unorganized Inbox | 0/TBD | Not started | - |

---
*Roadmap created: 2026-01-21*
*Last updated: 2026-01-25 after Phase 4 completion*
