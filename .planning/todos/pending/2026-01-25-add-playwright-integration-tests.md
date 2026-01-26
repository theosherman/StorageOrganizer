---
created: 2026-01-25T12:45
title: Add Playwright integration tests for completed features
area: testing
files:
  - src/frontend/pages/LocationsPage.vue
  - src/frontend/pages/LocationDetailPage.vue
  - src/frontend/pages/ContainerDetailPage.vue
  - src/frontend/pages/SearchPage.vue
  - src/frontend/pages/CapturePage.vue
---

## Problem

The app has completed 4 phases of functionality (auth, CRUD, photo capture, search) but lacks end-to-end integration tests. Key user flows should be validated:

- Authentication flow (Google OAuth callback simulation)
- Location CRUD (create, edit, delete with confirmation)
- Container CRUD within locations (hierarchy navigation)
- Item CRUD with tag management
- Photo capture flow (camera → preview → save)
- Search with text query and filters (location, container, tags)

Without E2E tests, regressions in user-facing flows may go undetected.

## Solution

TBD - Add Playwright test suite covering:

1. **Auth flow** - Login redirect, session persistence, logout
2. **Location management** - Create location, edit name, delete with confirmation
3. **Container management** - Create container in location, edit, delete
4. **Item management** - Create item in container, add tags, edit, delete
5. **Photo capture** - Mock camera API, capture flow, preview list
6. **Search** - Text search, filter by location/container/tag, empty states

Consider:
- Mock Google OAuth for test environment
- Test data seeding/cleanup strategy
- Camera API mocking for photo tests
