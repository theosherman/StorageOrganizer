import { test, expect } from './fixtures/auth'

test.describe('Location CRUD', () => {
  test('should create a new location', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Navigate to locations page
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')

    // Wait for FAB to be ready and click it
    const fab = page.locator('.v-fab button, button.v-fab')
    await fab.waitFor({ state: 'visible' })
    await fab.click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    // Fill the form
    await page.locator('.v-dialog .v-text-field input').fill('Test Location')
    await page.locator('.v-dialog .v-textarea textarea').fill('A test location description')

    // Submit the form
    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify location appears in list
    await expect(page.locator('.v-list-item-title:has-text("Test Location")')).toBeVisible()
  })

  test('should edit location name', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate a location
    mockStore.locations.push({
      id: 'loc-edit',
      name: 'Original Name',
      description: 'Original description',
      createdAt: new Date().toISOString()
    })

    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-list-item-title:has-text("Original Name")')).toBeVisible()

    // Click edit button on the location (first button in append slot)
    await page.locator('.v-list-item:has-text("Original Name") button').first().click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    // Update the name
    await page.locator('.v-dialog .v-text-field input').fill('Updated Name')
    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify updated name appears
    await expect(page.locator('.v-list-item-title:has-text("Updated Name")')).toBeVisible()
  })

  test('should delete location with confirmation', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate a location
    mockStore.locations.push({
      id: 'loc-delete',
      name: 'To Delete',
      createdAt: new Date().toISOString()
    })

    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-list-item-title:has-text("To Delete")')).toBeVisible()

    // Click delete button (last button in the list item append slot)
    await page.locator('.v-list-item:has-text("To Delete") button').last().click()

    // Confirm deletion in dialog
    await page.waitForSelector('.v-dialog:has-text("Delete Location")', { state: 'visible' })
    await page.locator('.v-dialog button:has-text("Delete")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify location is removed
    await expect(page.locator('.v-list-item-title:has-text("To Delete")')).not.toBeVisible()
  })

  test('should show empty state when no locations', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/locations')
    await page.waitForLoadState('networkidle')

    // Should show empty state message
    await expect(page.locator('text=No Locations Yet')).toBeVisible()
  })
})
