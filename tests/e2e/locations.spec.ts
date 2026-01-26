import { test, expect, setupApiMocks } from './fixtures/auth'

test.describe('Location CRUD', () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    setupApiMocks(authenticatedPage)
  })

  test('should create a new location', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Navigate to locations page
    await page.goto('/locations')
    await expect(page.locator('.v-app-bar-title')).toContainText('Locations')

    // Click FAB to open create dialog
    await page.locator('.v-fab').click()

    // Fill the form
    await page.locator('.v-dialog input[type="text"]').first().fill('Test Location')
    await page.locator('.v-dialog textarea').fill('A test location description')

    // Submit the form
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify location appears in list
    await expect(page.locator('.v-list-item-title:has-text("Test Location")')).toBeVisible()
  })

  test('should edit location name', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Create a location first
    await page.goto('/locations')
    await page.locator('.v-fab').click()
    await page.locator('.v-dialog input[type="text"]').first().fill('Original Name')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
    await expect(page.locator('.v-list-item-title:has-text("Original Name")')).toBeVisible()

    // Click edit button on the location
    await page.locator('.v-list-item:has-text("Original Name") .v-btn').first().click()

    // Update the name
    await page.locator('.v-dialog input[type="text"]').first().fill('Updated Name')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify updated name appears
    await expect(page.locator('.v-list-item-title:has-text("Updated Name")')).toBeVisible()
    await expect(page.locator('.v-list-item-title:has-text("Original Name")')).not.toBeVisible()
  })

  test('should delete location with confirmation', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Create a location first
    await page.goto('/locations')
    await page.locator('.v-fab').click()
    await page.locator('.v-dialog input[type="text"]').first().fill('To Delete')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
    await expect(page.locator('.v-list-item-title:has-text("To Delete")')).toBeVisible()

    // Click delete button (second button in the list item)
    await page.locator('.v-list-item:has-text("To Delete") .v-btn[color="error"], .v-list-item:has-text("To Delete") .v-btn').last().click()

    // Confirm deletion in dialog
    await expect(page.locator('.v-dialog:has-text("Delete Location")')).toBeVisible()
    await page.locator('.v-dialog .v-btn:has-text("Delete")').click()

    // Verify location is removed
    await expect(page.locator('.v-list-item-title:has-text("To Delete")')).not.toBeVisible()
  })

  test('should show empty state when no locations', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/locations')

    // Should show empty state message
    await expect(page.locator('text=No Locations Yet')).toBeVisible()
    await expect(page.locator('text=Start organizing by creating your first location')).toBeVisible()
  })
})
