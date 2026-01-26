import { test, expect } from './fixtures/auth'

test.describe('Navigation', () => {
  test('should navigate location -> containers -> items', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate full hierarchy
    mockStore.locations.push({
      id: 'loc-nav',
      name: 'Living Room',
      description: 'Main living area',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-nav',
      name: 'TV Cabinet',
      locationId: 'loc-nav',
      colorLabel: 'brown',
      createdAt: new Date().toISOString()
    })
    mockStore.items.push({
      id: 'item-nav',
      title: 'HDMI Cables',
      description: '3 HDMI cables',
      containerId: 'con-nav',
      tags: ['cables', 'electronics'],
      createdAt: new Date().toISOString()
    })

    // Start at locations page
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-app-bar-title')).toContainText('Locations')
    await expect(page.locator('.v-list-item-title:has-text("Living Room")')).toBeVisible()

    // Click on location to see containers
    await page.locator('.v-list-item:has-text("Living Room")').click()
    await page.waitForURL(/\/locations\/loc-nav/)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-app-bar-title')).toContainText('Living Room')
    await expect(page.locator('.v-list-item-title:has-text("TV Cabinet")')).toBeVisible()

    // Click on container to see items
    await page.locator('.v-list-item:has-text("TV Cabinet")').click()
    await page.waitForURL(/\/containers\/con-nav/)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-app-bar-title')).toContainText('TV Cabinet')
    await expect(page.locator('.v-card-title:has-text("HDMI Cables")')).toBeVisible()
  })

  test('should navigate back using back button', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate hierarchy
    mockStore.locations.push({
      id: 'loc-nav',
      name: 'Living Room',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-nav',
      name: 'TV Cabinet',
      locationId: 'loc-nav',
      createdAt: new Date().toISOString()
    })

    // Navigate through the app
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await page.locator('.v-list-item:has-text("Living Room")').click()
    await page.waitForURL(/\/locations\/loc-nav/)
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.v-app-bar-title')).toContainText('Living Room')

    // Click back button in app bar
    await page.locator('.v-app-bar button').first().click()

    // Should go back to locations
    await page.waitForURL('/locations')
  })

  test('should access search from locations page', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate a location
    mockStore.locations.push({
      id: 'loc-nav',
      name: 'Living Room',
      createdAt: new Date().toISOString()
    })

    await page.goto('/locations')
    await page.waitForLoadState('networkidle')

    // The search button is in the app bar - find the button with magnify icon
    // On locations page, user menu is also a button, so search is index 0 or we need to look at icon
    await page.locator('.v-app-bar button:has(svg)').first().click()
    await page.waitForURL(/\/search/)
  })

  test('should show location name in location detail header', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    mockStore.locations.push({
      id: 'loc-nav',
      name: 'Living Room',
      createdAt: new Date().toISOString()
    })

    // Navigate via locations list to populate the ref
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await page.locator('.v-list-item:has-text("Living Room")').click()
    await page.waitForURL(/\/locations\/loc-nav/)
    await page.waitForLoadState('networkidle')

    // Verify location name appears in header
    await expect(page.locator('.v-app-bar-title')).toContainText('Living Room')
  })

  test('should handle direct URL navigation to container', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate hierarchy
    mockStore.locations.push({
      id: 'loc-nav',
      name: 'Living Room',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-nav',
      name: 'TV Cabinet',
      locationId: 'loc-nav',
      createdAt: new Date().toISOString()
    })
    mockStore.items.push({
      id: 'item-nav',
      title: 'HDMI Cables',
      containerId: 'con-nav',
      tags: [],
      createdAt: new Date().toISOString()
    })

    // Navigate directly to container page - container detail page fetches container by ID
    await page.goto('/containers/con-nav')
    await page.waitForLoadState('networkidle')

    // Should load and display container info (ContainerDetailPage uses getContainer which fetches by ID)
    await expect(page.locator('.v-app-bar-title')).toContainText('TV Cabinet')
    await expect(page.locator('.v-card-title:has-text("HDMI Cables")')).toBeVisible()
  })
})
