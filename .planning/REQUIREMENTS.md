# Requirements: StorageOrganizer

**Defined:** 2026-01-21
**Core Value:** Find what you have before buying another one

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Authentication

- [x] **AUTH-01**: User can sign in with Google OAuth
- [x] **AUTH-02**: User session persists across browser refresh

### Locations

- [x] **LOC-01**: User can create location with name and description
- [x] **LOC-02**: User can edit location name and description
- [x] **LOC-03**: User can delete location (with confirmation)
- [x] **LOC-04**: User can view list of their locations

### Containers

- [x] **CONT-01**: User can create container with name, description, photo, color label
- [x] **CONT-02**: User can assign container to a location
- [x] **CONT-03**: User can edit container details
- [x] **CONT-04**: User can delete container (with confirmation)
- [x] **CONT-05**: User can view containers within a location
- [ ] **CONT-06**: Container without location appears in Unorganized section

### Items

- [x] **ITEM-01**: User can create item with title, description, images, tags
- [x] **ITEM-02**: User can assign item to a container
- [x] **ITEM-03**: User can edit item details
- [x] **ITEM-04**: User can delete item (with confirmation)
- [x] **ITEM-05**: User can view items within a container
- [ ] **ITEM-06**: Item without container or with default title appears in Unorganized section

### Photo Capture

- [x] **PHOTO-01**: User can take photo using device camera
- [x] **PHOTO-02**: User can add multiple photos to an item
- [x] **PHOTO-03**: User sees photo preview before saving
- [x] **PHOTO-04**: Main page has prominent camera button for quick capture
- [x] **PHOTO-05**: After capture, user sees preview list with title field and container dropdown
- [x] **PHOTO-06**: User can take additional photos via + button in preview list
- [x] **PHOTO-07**: Container dropdown allows typing to create new container inline
- [x] **PHOTO-08**: Default container is last-used container (if any)
- [ ] **PHOTO-09**: Default title is timestamp (recognized as unorganized by app)

### Tags

- [x] **TAG-01**: User can create custom tags
- [x] **TAG-02**: User can assign multiple tags to an item
- [x] **TAG-03**: User can remove tags from an item
- [x] **TAG-04**: Tags are personal to each user

### Search

- [x] **SRCH-01**: User can search from main page search bar
- [x] **SRCH-02**: Search matches item titles, descriptions, tags
- [x] **SRCH-03**: Search matches container names and location names
- [x] **SRCH-04**: Search supports partial matching (e.g., "screw" finds "screwdriver")
- [x] **SRCH-05**: User can filter results by location
- [x] **SRCH-06**: User can filter results by container
- [x] **SRCH-07**: User can filter results by tag

### UI/UX

- [ ] **UI-01**: App is mobile-first responsive design
- [ ] **UI-02**: Main page shows search bar and camera button
- [ ] **UI-03**: User can toggle dark/light mode
- [ ] **UI-04**: App is installable as PWA (add to home screen)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Authentication

- **AUTH-03**: User can switch between multiple Google accounts

### Containers

- **CONT-07**: User can generate QR code for container
- **CONT-08**: User can print QR code label

### Batch Operations

- **BATCH-01**: User can select multiple items
- **BATCH-02**: User can move selected items to different container
- **BATCH-03**: User can apply tag to selected items
- **BATCH-04**: User can delete selected items

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Offline mode | Complexity not worth it, always-connected assumption |
| Sharing between users | Personal inventory only, avoids real-time complexity |
| Barcode/QR scanning | Manual entry sufficient, scanning adds mobile complexity |
| Export/import | Not needed initially, can add if users request |
| Insurance valuation | Wrong use case — this is for findability, not documentation |
| Serial number tracking | Wrong use case — targeting everyday items, not assets |
| AI image recognition | High complexity, can add post-MVP when proven |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1 | Complete |
| AUTH-02 | Phase 1 | Complete |
| LOC-01 | Phase 2 | Complete |
| LOC-02 | Phase 2 | Complete |
| LOC-03 | Phase 2 | Complete |
| LOC-04 | Phase 2 | Complete |
| CONT-01 | Phase 2 | Complete |
| CONT-02 | Phase 2 | Complete |
| CONT-03 | Phase 2 | Complete |
| CONT-04 | Phase 2 | Complete |
| CONT-05 | Phase 2 | Complete |
| CONT-06 | Phase 6 | Pending |
| ITEM-01 | Phase 2 | Complete |
| ITEM-02 | Phase 2 | Complete |
| ITEM-03 | Phase 2 | Complete |
| ITEM-04 | Phase 2 | Complete |
| ITEM-05 | Phase 2 | Complete |
| ITEM-06 | Phase 6 | Pending |
| PHOTO-01 | Phase 3 | Complete |
| PHOTO-02 | Phase 3 | Complete |
| PHOTO-03 | Phase 3 | Complete |
| PHOTO-04 | Phase 3 | Complete |
| PHOTO-05 | Phase 3 | Complete |
| PHOTO-06 | Phase 3 | Complete |
| PHOTO-07 | Phase 3 | Complete |
| PHOTO-08 | Phase 3 | Complete |
| PHOTO-09 | Phase 6 | Pending |
| TAG-01 | Phase 4 | Complete |
| TAG-02 | Phase 4 | Complete |
| TAG-03 | Phase 4 | Complete |
| TAG-04 | Phase 4 | Complete |
| SRCH-01 | Phase 4 | Complete |
| SRCH-02 | Phase 4 | Complete |
| SRCH-03 | Phase 4 | Complete |
| SRCH-04 | Phase 4 | Complete |
| SRCH-05 | Phase 4 | Complete |
| SRCH-06 | Phase 4 | Complete |
| SRCH-07 | Phase 4 | Complete |
| UI-01 | Phase 5 | Pending |
| UI-02 | Phase 5 | Pending |
| UI-03 | Phase 5 | Pending |
| UI-04 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 38 total
- Mapped to phases: 38
- Unmapped: 0

---
*Requirements defined: 2026-01-21*
*Last updated: 2026-01-25 after Phase 4 completion*
