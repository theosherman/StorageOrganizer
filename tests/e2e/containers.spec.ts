import { test, expect } from './fixtures/auth'

test.describe('Container CRUD', () => {
  test('should create container in location', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate a location
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      description: 'For container tests',
      createdAt: new Date().toISOString()
    })

    // Navigate via locations list to populate the locations ref
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await page.locator('.v-list-item:has-text("Test Location")').click()
    await page.waitForURL(/\/locations\/loc-1/)
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.v-app-bar-title')).toContainText('Test Location')

    // Wait for FAB to be ready and click it
    const fab = page.locator('.v-fab button, button.v-fab')
    await fab.waitFor({ state: 'visible' })
    await fab.click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    // Fill the container form (first text field is the name)
    await page.locator('.v-dialog .v-text-field input').first().fill('Storage Box')
    await page.locator('.v-dialog .v-textarea textarea').fill('Blue plastic box')

    // Submit the form
    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify container appears in list
    await expect(page.locator('.v-list-item-title:has-text("Storage Box")')).toBeVisible()
  })

  test('should edit container details', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate location and container
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-edit',
      name: 'Original Container',
      locationId: 'loc-1',
      createdAt: new Date().toISOString()
    })

    // Navigate via locations list
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await page.locator('.v-list-item:has-text("Test Location")').click()
    await page.waitForURL(/\/locations\/loc-1/)
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.v-list-item-title:has-text("Original Container")')).toBeVisible()

    // Click edit button
    await page.locator('.v-list-item:has-text("Original Container") button').first().click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    // Update name (first text field is the name)
    await page.locator('.v-dialog .v-text-field input').first().fill('Renamed Container')
    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify updated name
    await expect(page.locator('.v-list-item-title:has-text("Renamed Container")')).toBeVisible()
  })

  test('should delete container with confirmation', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate location and container
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-delete',
      name: 'Container to Delete',
      locationId: 'loc-1',
      createdAt: new Date().toISOString()
    })

    // Navigate via locations list
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await page.locator('.v-list-item:has-text("Test Location")').click()
    await page.waitForURL(/\/locations\/loc-1/)
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.v-list-item-title:has-text("Container to Delete")')).toBeVisible()

    // Click delete button
    await page.locator('.v-list-item:has-text("Container to Delete") button').last().click()

    // Confirm deletion
    await page.waitForSelector('.v-dialog:has-text("Delete Container")', { state: 'visible' })
    await page.locator('.v-dialog button:has-text("Delete")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify removed
    await expect(page.locator('.v-list-item-title:has-text("Container to Delete")')).not.toBeVisible()
  })

  test('should show empty state when no containers', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate location only
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })

    // Navigate via locations list
    await page.goto('/locations')
    await page.waitForLoadState('networkidle')
    await page.locator('.v-list-item:has-text("Test Location")').click()
    await page.waitForURL(/\/locations\/loc-1/)
    await page.waitForLoadState('networkidle')

    // Should show empty state
    await expect(page.locator('text=No Containers Yet')).toBeVisible()
  })
})
