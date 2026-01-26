---
phase: 03-photo-capture
plan: 04
subsystem: ui
tags: [vue, vuetify, pug, capture-flow, navigation, r2-upload]

# Dependency graph
requires:
  - phase: 03-02
    provides: useCamera, usePhotoUpload, useLastUsedContainer composables
  - phase: 03-03
    provides: CameraCapture, PhotoPreviewList, ContainerCombobox components
provides:
  - Complete capture page with camera-to-save workflow
  - Camera FAB on all authenticated pages
  - Direct R2 upload via worker binding
affects: [photo-capture-workflow, main-navigation]

# Tech tracking
tech-stack:
  added: []
  removed:
    - aws4fetch (no longer needed for presigned URLs)
  patterns:
    - "Direct R2 upload via worker binding (simpler than presigned URLs)"
    - "Two-mode page pattern: camera mode and preview mode"
    - "FAB positioned fixed with authenticated-only visibility"

key-files:
  created:
    - src/frontend/pages/CapturePage.vue
  modified:
    - src/frontend/router/index.ts
    - src/frontend/App.vue
    - src/backend/routes/photos.ts
    - src/frontend/composables/usePhotoUpload.ts

key-decisions:
  - "Direct R2 upload via worker binding instead of presigned URLs - simpler, no extra secrets"
  - "Camera FAB at bottom-right, offset above page FABs (88px from bottom)"
  - "Timestamp default title format: MM/DD HH:MM for unorganized inbox"
  - "Container required for save (unorganized inbox container comes in Phase 6)"

patterns-established:
  - "Direct upload pattern: POST binary to /api/photos/upload/:itemId"
  - "Two-mode capture flow: camera → preview with back navigation"
  - "Global FAB pattern: authenticated pages show camera button"

# Metrics
duration: multi-session
completed: 2026-01-25
---

# Phase 3 Plan 4: Capture Flow Page & Navigation Summary

**Complete capture workflow with camera FAB, multi-photo capture, and direct R2 upload**

## Performance

- **Duration:** Multi-session (initial implementation + bug fixes)
- **Completed:** 2026-01-25
- **Tasks:** 2 auto + 1 human verification
- **Files modified:** 6

## Accomplishments
- CapturePage with two-mode workflow (camera capture → preview/save)
- Camera FAB visible on all authenticated pages (except capture and login)
- /capture route added to router
- Fixed capturePhoto race condition in useCamera.ts
- Changed from presigned URLs to direct R2 upload via worker binding
- Photos successfully saving to R2 and items created in D1

## Key Bug Fixes

**1. capturePhoto race condition (useCamera.ts)**
- Problem: Created new video element and waited for onloadedmetadata, but metadata may already be loaded
- Fix: Accept existing video element from template instead of creating new one

**2. R2 presigned URL format (photos.ts)**
- Problem: Wrong URL format `https://<bucket>.<account>.r2.cloudflarestorage.com`
- Initial fix: Corrected to `https://<account>.r2.cloudflarestorage.com/<bucket>/<key>`

**3. R2 secrets not configured**
- Problem: Presigned URL approach required R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY secrets
- Fix: Switched to direct upload via worker using R2_IMAGES binding (already configured)

## Files Created/Modified
- `src/frontend/pages/CapturePage.vue` - Two-mode capture page with photo preview and save flow
- `src/frontend/router/index.ts` - Added /capture route
- `src/frontend/App.vue` - Added camera FAB with authenticated visibility
- `src/backend/routes/photos.ts` - Changed from presigned URL to direct upload endpoint
- `src/frontend/composables/usePhotoUpload.ts` - Updated to POST directly to worker
- `src/frontend/composables/useCamera.ts` - Fixed capturePhoto to accept video element
- `src/frontend/components/CameraCapture.vue` - Pass videoRef to capturePhoto
- `src/shared/types.ts` - Removed unused R2 credential types

## Architecture Change: Direct Upload vs Presigned URLs

**Before (presigned URLs):**
1. Frontend requests presigned URL from worker
2. Worker signs URL with R2 API credentials
3. Frontend uploads directly to R2 via presigned URL

**After (direct upload):**
1. Frontend POSTs compressed image to worker
2. Worker stores in R2 using binding (no credentials needed)
3. Worker creates image record in D1

**Rationale:** Simpler architecture, no additional secrets to configure, R2 binding already available.

## Deviations from Plan

1. **Upload approach changed** - Plan specified presigned URLs, implemented direct upload instead due to missing R2 API credentials
2. **capturePhoto signature changed** - Now requires video element parameter (not in original plan)

## Issues Encountered

1. Permission denied on dist/ folder during deploy (fixed with sudo rm)
2. 500 error on presigned-url endpoint (missing R2 credentials → switched approach)

## User Verification

User confirmed:
- Photos capture successfully
- Photos save to R2
- Items created in D1
- Redirect to container detail works

## Phase 3 Complete

All success criteria met:
- [x] Main page displays prominent camera button (FAB on all authenticated pages)
- [x] User can take photo using device camera and see preview
- [x] User can add multiple photos via + button
- [x] Preview list shows photos with title field and container dropdown
- [x] Container dropdown supports inline creation
- [x] Default container is last-used container
- [x] Photos stored and retrieved successfully (R2 working)
- [x] User can complete capture flow and see items in container view

---
*Phase: 03-photo-capture*
*Completed: 2026-01-25*
