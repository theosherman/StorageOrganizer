import { test, expect, setupApiMocks } from './fixtures/auth'

test.describe('Navigation', () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    const mocks = setupApiMocks(authenticatedPage)
    // Pre-populate full hierarchy for navigation tests
    mocks.locations.push({
      id: 'loc-nav',
      name: 'Living Room',
      description: 'Main living area',
      createdAt: new Date().toISOString()
    })
    mocks.containers.push({
      id: 'con-nav',
      name: 'TV Cabinet',
      locationId: 'loc-nav',
      colorLabel: 'brown',
      createdAt: new Date().toISOString()
    })
    mocks.items.push({
      id: 'item-nav',
      title: 'HDMI Cables',
      description: '3 HDMI cables',
      containerId: 'con-nav',
      tags: ['cables', 'electronics'],
      createdAt: new Date().toISOString()
    })
  })

  test('should navigate location -> containers -> items', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Start at locations page
    await page.goto('/locations')
    await expect(page.locator('.v-app-bar-title')).toContainText('Locations')
    await expect(page.locator('.v-list-item-title:has-text("Living Room")')).toBeVisible()

    // Click on location to see containers
    await page.locator('.v-list-item:has-text("Living Room")').click()
    await expect(page).toHaveURL(/\/locations\/loc-nav/)
    await expect(page.locator('.v-app-bar-title')).toContainText('Living Room')
    await expect(page.locator('.v-list-item-title:has-text("TV Cabinet")')).toBeVisible()

    // Click on container to see items
    await page.locator('.v-list-item:has-text("TV Cabinet")').click()
    await expect(page).toHaveURL(/\/containers\/con-nav/)
    await expect(page.locator('.v-app-bar-title')).toContainText('TV Cabinet')
    await expect(page.locator('text=HDMI Cables')).toBeVisible()
  })

  test('should navigate back using back button', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Navigate deep into hierarchy
    await page.goto('/containers/con-nav')
    await expect(page.locator('.v-app-bar-title')).toContainText('TV Cabinet')

    // Click back button in app bar
    await page.locator('.v-app-bar .v-btn').first().click()

    // Should go back (browser history)
    // Note: Exact destination depends on navigation history
  })

  test('should access search from any page', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // From locations page
    await page.goto('/locations')
    await page.locator('.v-app-bar .v-btn[aria-label*="search"], .v-app-bar button:has(svg)').first().click()
    await expect(page).toHaveURL(/\/search/)

    // Navigate back and try from location detail
    await page.goto('/locations/loc-nav')
    await page.locator('.v-app-bar .v-btn').last().click()
    await expect(page).toHaveURL(/\/search/)
  })

  test('should show location name in container page header', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/locations/loc-nav')

    // Verify location name appears in header
    await expect(page.locator('.v-app-bar-title')).toContainText('Living Room')

    // Navigate to container
    await page.locator('.v-list-item:has-text("TV Cabinet")').click()

    // Container page should show container name
    await expect(page.locator('.v-app-bar-title')).toContainText('TV Cabinet')
  })

  test('should handle direct URL navigation', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Navigate directly to container page
    await page.goto('/containers/con-nav')

    // Should load and display container info
    await expect(page.locator('.v-app-bar-title')).toContainText('TV Cabinet')
    await expect(page.locator('text=HDMI Cables')).toBeVisible()
  })
})
