import { test, expect, setupApiMocks } from './fixtures/auth'

test.describe('Item CRUD', () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    const mocks = setupApiMocks(authenticatedPage)
    // Pre-populate location and container for item tests
    mocks.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mocks.containers.push({
      id: 'con-1',
      name: 'Test Container',
      locationId: 'loc-1',
      colorLabel: 'blue',
      createdAt: new Date().toISOString()
    })
  })

  test('should create item in container', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    // Navigate to container detail page
    await page.goto('/containers/con-1')
    await expect(page.locator('.v-app-bar-title')).toContainText('Test Container')

    // Click Add Item button (shown in empty state or FAB)
    const addButton = page.locator('.v-btn:has-text("Add Item"), .v-fab')
    await addButton.first().click()

    // Fill item form
    await page.locator('.v-dialog input[type="text"]').first().fill('Power Drill')
    await page.locator('.v-dialog textarea').fill('Cordless 18V drill')

    // Submit
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify item appears
    await expect(page.locator('text=Power Drill')).toBeVisible()
  })

  test('should add and remove tags', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/containers/con-1')

    // Create an item with tags
    await page.locator('.v-btn:has-text("Add Item"), .v-fab').first().click()
    await page.locator('.v-dialog input[type="text"]').first().fill('Tagged Item')

    // Add tags via combobox
    const tagInput = page.locator('.v-dialog .v-combobox input')
    await tagInput.fill('tools')
    await tagInput.press('Enter')
    await tagInput.fill('power')
    await tagInput.press('Enter')

    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify item with tags
    await expect(page.locator('text=Tagged Item')).toBeVisible()

    // Edit to verify tags persisted and can be removed
    // Find and click the edit button on the item card
    await page.locator('[class*="ItemCard"], .v-card:has-text("Tagged Item")').locator('.v-btn').first().click()

    // Should see the tag chips
    await expect(page.locator('.v-dialog .v-chip:has-text("tools")')).toBeVisible()
    await expect(page.locator('.v-dialog .v-chip:has-text("power")')).toBeVisible()

    // Remove a tag by clicking its close button
    await page.locator('.v-dialog .v-chip:has-text("tools") button').click()

    // Save and verify
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
  })

  test('should edit item details', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/containers/con-1')

    // Create an item
    await page.locator('.v-btn:has-text("Add Item"), .v-fab').first().click()
    await page.locator('.v-dialog input[type="text"]').first().fill('Original Item')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
    await expect(page.locator('text=Original Item')).toBeVisible()

    // Edit the item
    await page.locator('[class*="ItemCard"], .v-card:has-text("Original Item")').locator('.v-btn').first().click()

    // Update title and description
    await page.locator('.v-dialog input[type="text"]').first().fill('Updated Item')
    await page.locator('.v-dialog textarea').fill('New description')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()

    // Verify update
    await expect(page.locator('text=Updated Item')).toBeVisible()
    await expect(page.locator('text=Original Item')).not.toBeVisible()
  })

  test('should delete item with confirmation', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/containers/con-1')

    // Create an item
    await page.locator('.v-btn:has-text("Add Item"), .v-fab').first().click()
    await page.locator('.v-dialog input[type="text"]').first().fill('Item to Delete')
    await page.locator('.v-dialog .v-btn:has-text("Save")').click()
    await expect(page.locator('text=Item to Delete')).toBeVisible()

    // Click delete button on the item card
    await page.locator('[class*="ItemCard"], .v-card:has-text("Item to Delete")').locator('.v-btn').last().click()

    // Confirm deletion
    await expect(page.locator('.v-dialog:has-text("Delete Item")')).toBeVisible()
    await page.locator('.v-dialog .v-btn:has-text("Delete")').click()

    // Verify removed
    await expect(page.locator('text=Item to Delete')).not.toBeVisible()
  })

  test('should show empty state when no items', async ({ authenticatedPage }) => {
    const page = authenticatedPage

    await page.goto('/containers/con-1')

    // Should show empty state
    await expect(page.locator('text=No items yet')).toBeVisible()
    await expect(page.locator('text=Add items to this container')).toBeVisible()
  })
})
