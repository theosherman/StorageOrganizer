import { test, expect, setupApiMocks } from './fixtures/auth'

test.describe('Container CRUD', () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    const mocks = setupApiMocks(authenticatedPage)
    // Pre-populate a location for container tests
    mocks.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      description: 'For container tests',
      createdAt: new Date().toISOString()
    })
  })

  test('should create container in location', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Navigate to location detail page
    await page.goto('/locations/loc-1')
    await expect(page.locator('.v-app-bar-title')).toContainText('Test Location')

    // Click FAB to open create dialog
    await page.locator('.v-fab').click()

    // Fill the container form
    await page.locator('.v-dialog input[type="text"]').first().fill('Storage Box')
    await page.locator('.v-dialog textarea').fill('Blue plastic box')

    // Select a color (optional)
    await page.locator('.v-dialog .v-select').click()
    await page.locator('.v-list-item:has-text("blue")').click()

    // Submit the form
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify container appears in list
    await expect(page.locator('.v-list-item-title:has-text("Storage Box")')).toBeVisible()
  })

  test('should edit container details', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Create a container first
    await page.goto('/locations/loc-1')
    await page.locator('.v-fab').click()
    await page.locator('.v-dialog input[type="text"]').first().fill('Original Container')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
    await expect(page.locator('.v-list-item-title:has-text("Original Container")')).toBeVisible()

    // Click edit button
    await page.locator('.v-list-item:has-text("Original Container") .v-btn').first().click()

    // Update name and add color
    await page.locator('.v-dialog input[type="text"]').first().fill('Renamed Container')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify updated name
    await expect(page.locator('.v-list-item-title:has-text("Renamed Container")')).toBeVisible()
  })

  test('should delete container with confirmation', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Create a container first
    await page.goto('/locations/loc-1')
    await page.locator('.v-fab').click()
    await page.locator('.v-dialog input[type="text"]').first().fill('Container to Delete')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
    await expect(page.locator('.v-list-item-title:has-text("Container to Delete")')).toBeVisible()

    // Click delete button
    await page.locator('.v-list-item:has-text("Container to Delete") .v-btn').last().click()

    // Confirm deletion
    await expect(page.locator('.v-dialog:has-text("Delete Container")')).toBeVisible()
    await page.locator('.v-dialog .v-btn:has-text("Delete")').click()

    // Verify removed
    await expect(page.locator('.v-list-item-title:has-text("Container to Delete")')).not.toBeVisible()
  })

  test('should show empty state when no containers', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/locations/loc-1')

    // Should show empty state
    await expect(page.locator('text=No Containers Yet')).toBeVisible()
    await expect(page.locator('text=Add containers to organize items')).toBeVisible()
  })
})
