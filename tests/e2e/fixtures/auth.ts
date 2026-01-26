import { test as base, Page } from '@playwright/test'

// Mock user data matching useAuth.ts User interface
const mockUser = {
  email: 'test@example.com',
  name: 'Test User',
  pictureUrl: undefined,
}

// In-memory store for mock data
interface MockStore {
  locations: any[]
  containers: any[]
  items: any[]
  nextId: number
}

// Set up all API mocks for a page
async function setupApiMocks(page: Page, store: MockStore) {
  // Mock auth endpoint
  await page.route('**/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ user: mockUser }),
    })
  })

  // Mock locations - handle all /api/locations/* requests
  await page.route(/\/api\/locations/, async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const pathname = new URL(url).pathname

    // /api/locations/:id/stats
    if (pathname.match(/\/api\/locations\/[^/]+\/stats$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ containerCount: 0 }),
      })
      return
    }

    // /api/locations/:id (GET, PATCH, DELETE)
    const singleMatch = pathname.match(/\/api\/locations\/([^/]+)$/)
    if (singleMatch) {
      const id = singleMatch[1]

      if (method === 'GET') {
        const location = store.locations.find(l => l.id === id)
        if (location) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(location),
          })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }

      if (method === 'PATCH') {
        const body = route.request().postDataJSON()
        const idx = store.locations.findIndex(l => l.id === id)
        if (idx >= 0) {
          store.locations[idx] = { ...store.locations[idx], ...body }
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(store.locations[idx]),
          })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }

      if (method === 'DELETE') {
        const idx = store.locations.findIndex(l => l.id === id)
        if (idx >= 0) {
          store.locations.splice(idx, 1)
          await route.fulfill({ status: 204 })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }
    }

    // /api/locations (GET, POST)
    if (pathname === '/api/locations') {
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(store.locations),
        })
        return
      }

      if (method === 'POST') {
        const body = route.request().postDataJSON()
        const newLocation = { id: `loc-${store.nextId++}`, ...body, createdAt: new Date().toISOString() }
        store.locations.push(newLocation)
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(newLocation),
        })
        return
      }
    }

    await route.continue()
  })

  // Mock containers - handle all /api/containers/* requests
  await page.route(/\/api\/containers/, async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const urlObj = new URL(url)
    const pathname = urlObj.pathname

    // /api/containers/:id/stats
    if (pathname.match(/\/api\/containers\/[^/]+\/stats$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ itemCount: 0 }),
      })
      return
    }

    // /api/containers/:id (GET, PATCH, DELETE)
    const singleMatch = pathname.match(/\/api\/containers\/([^/]+)$/)
    if (singleMatch) {
      const id = singleMatch[1]

      if (method === 'GET') {
        const container = store.containers.find(c => c.id === id)
        if (container) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(container),
          })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }

      if (method === 'PATCH') {
        const body = route.request().postDataJSON()
        const idx = store.containers.findIndex(c => c.id === id)
        if (idx >= 0) {
          store.containers[idx] = { ...store.containers[idx], ...body }
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(store.containers[idx]),
          })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }

      if (method === 'DELETE') {
        const idx = store.containers.findIndex(c => c.id === id)
        if (idx >= 0) {
          store.containers.splice(idx, 1)
          await route.fulfill({ status: 204 })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }
    }

    // /api/containers (GET with optional locationId, POST)
    if (pathname === '/api/containers') {
      if (method === 'GET') {
        const locationId = urlObj.searchParams.get('locationId')
        const filtered = locationId
          ? store.containers.filter(c => c.locationId === locationId)
          : store.containers
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(filtered),
        })
        return
      }

      if (method === 'POST') {
        const body = route.request().postDataJSON()
        const newContainer = { id: `con-${store.nextId++}`, ...body, createdAt: new Date().toISOString() }
        store.containers.push(newContainer)
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(newContainer),
        })
        return
      }
    }

    await route.continue()
  })

  // Mock items - handle all /api/items/* requests
  await page.route(/\/api\/items/, async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const urlObj = new URL(url)
    const pathname = urlObj.pathname

    // /api/items/:id (GET, PATCH, DELETE)
    const singleMatch = pathname.match(/\/api\/items\/([^/]+)$/)
    if (singleMatch) {
      const id = singleMatch[1]

      if (method === 'GET') {
        const item = store.items.find(i => i.id === id)
        if (item) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(item),
          })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }

      if (method === 'PATCH') {
        const body = route.request().postDataJSON()
        const idx = store.items.findIndex(i => i.id === id)
        if (idx >= 0) {
          store.items[idx] = { ...store.items[idx], ...body }
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(store.items[idx]),
          })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }

      if (method === 'DELETE') {
        const idx = store.items.findIndex(i => i.id === id)
        if (idx >= 0) {
          store.items.splice(idx, 1)
          await route.fulfill({ status: 204 })
        } else {
          await route.fulfill({ status: 404 })
        }
        return
      }
    }

    // /api/items (GET with optional containerId, POST)
    if (pathname === '/api/items') {
      if (method === 'GET') {
        const containerId = urlObj.searchParams.get('containerId')
        const filtered = containerId
          ? store.items.filter(i => i.containerId === containerId)
          : store.items
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(filtered),
        })
        return
      }

      if (method === 'POST') {
        const body = route.request().postDataJSON()
        const newItem = {
          id: `item-${store.nextId++}`,
          ...body,
          tags: body.tags || [],
          createdAt: new Date().toISOString()
        }
        store.items.push(newItem)
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(newItem),
        })
        return
      }
    }

    await route.continue()
  })

  // Mock search endpoint
  await page.route('**/api/search*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })
}

// Create a fresh store for each test
function createStore(): MockStore {
  return {
    locations: [],
    containers: [],
    items: [],
    nextId: 1,
  }
}

// Extend base test with authenticated page fixture
export const test = base.extend<{
  authenticatedPage: Page
  mockStore: MockStore
}>({
  mockStore: async ({}, use) => {
    const store = createStore()
    await use(store)
  },
  authenticatedPage: async ({ page, mockStore }, use) => {
    // Set up all API mocks BEFORE any navigation
    await setupApiMocks(page, mockStore)
    await use(page)
  },
})

export { expect } from '@playwright/test'
