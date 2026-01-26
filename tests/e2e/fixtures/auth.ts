import { test as base, Page } from '@playwright/test'

// Mock user data matching useAuth.ts User interface
const mockUser = {
  email: 'test@example.com',
  name: 'Test User',
  pictureUrl: undefined,
}

// Extend base test with authenticated page fixture
export const test = base.extend<{ authenticatedPage: Page }>({
  authenticatedPage: async ({ page }, use) => {
    // Mock the /auth/me endpoint to return authenticated user
    await page.route('**/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: mockUser }),
      })
    })

    // Navigate to ensure mocks are active
    await page.goto('/')

    await use(page)
  },
})

export { expect } from '@playwright/test'

// Helper to set up API mocks for CRUD operations
export function setupApiMocks(page: Page) {
  // Track created entities for mock responses
  const locations: any[] = []
  const containers: any[] = []
  const items: any[] = []
  let nextId = 1

  // Mock locations endpoints
  page.route('**/api/locations', async (route) => {
    const method = route.request().method()

    if (method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(locations),
      })
    } else if (method === 'POST') {
      const body = route.request().postDataJSON()
      const newLocation = { id: `loc-${nextId++}`, ...body, createdAt: new Date().toISOString() }
      locations.push(newLocation)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(newLocation),
      })
    } else {
      await route.continue()
    }
  })

  page.route('**/api/locations/*/stats', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ count: 0 }),
    })
  })

  page.route('**/api/locations/*', async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const id = url.split('/').pop()?.split('?')[0]

    if (method === 'PUT' || method === 'PATCH') {
      const body = route.request().postDataJSON()
      const idx = locations.findIndex(l => l.id === id)
      if (idx >= 0) {
        locations[idx] = { ...locations[idx], ...body }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(locations[idx]),
        })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else if (method === 'DELETE') {
      const idx = locations.findIndex(l => l.id === id)
      if (idx >= 0) {
        locations.splice(idx, 1)
        await route.fulfill({ status: 204 })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else {
      await route.continue()
    }
  })

  // Mock containers endpoints
  page.route('**/api/containers', async (route) => {
    const method = route.request().method()
    const url = route.request().url()

    if (method === 'GET') {
      const locationId = new URL(url).searchParams.get('locationId')
      const filtered = locationId
        ? containers.filter(c => c.locationId === locationId)
        : containers
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filtered),
      })
    } else if (method === 'POST') {
      const body = route.request().postDataJSON()
      const newContainer = { id: `con-${nextId++}`, ...body, createdAt: new Date().toISOString() }
      containers.push(newContainer)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(newContainer),
      })
    } else {
      await route.continue()
    }
  })

  page.route('**/api/containers/*/stats', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ count: 0 }),
    })
  })

  page.route('**/api/containers/*', async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const id = url.split('/').pop()?.split('?')[0]

    if (method === 'GET') {
      const container = containers.find(c => c.id === id)
      if (container) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(container),
        })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else if (method === 'PUT' || method === 'PATCH') {
      const body = route.request().postDataJSON()
      const idx = containers.findIndex(c => c.id === id)
      if (idx >= 0) {
        containers[idx] = { ...containers[idx], ...body }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(containers[idx]),
        })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else if (method === 'DELETE') {
      const idx = containers.findIndex(c => c.id === id)
      if (idx >= 0) {
        containers.splice(idx, 1)
        await route.fulfill({ status: 204 })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else {
      await route.continue()
    }
  })

  // Mock items endpoints
  page.route('**/api/items', async (route) => {
    const method = route.request().method()
    const url = route.request().url()

    if (method === 'GET') {
      const containerId = new URL(url).searchParams.get('containerId')
      const filtered = containerId
        ? items.filter(i => i.containerId === containerId)
        : items
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filtered),
      })
    } else if (method === 'POST') {
      const body = route.request().postDataJSON()
      const newItem = {
        id: `item-${nextId++}`,
        ...body,
        tags: body.tags || [],
        createdAt: new Date().toISOString()
      }
      items.push(newItem)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(newItem),
      })
    } else {
      await route.continue()
    }
  })

  page.route('**/api/items/*', async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const id = url.split('/').pop()?.split('?')[0]

    if (method === 'GET') {
      const item = items.find(i => i.id === id)
      if (item) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(item),
        })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else if (method === 'PUT' || method === 'PATCH') {
      const body = route.request().postDataJSON()
      const idx = items.findIndex(i => i.id === id)
      if (idx >= 0) {
        items[idx] = { ...items[idx], ...body }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(items[idx]),
        })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else if (method === 'DELETE') {
      const idx = items.findIndex(i => i.id === id)
      if (idx >= 0) {
        items.splice(idx, 1)
        await route.fulfill({ status: 204 })
      } else {
        await route.fulfill({ status: 404 })
      }
    } else {
      await route.continue()
    }
  })

  return { locations, containers, items }
}
