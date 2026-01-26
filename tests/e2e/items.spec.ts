import { test, expect } from './fixtures/auth'

test.describe('Item CRUD', () => {
  test('should create item in container', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate location and container
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-1',
      name: 'Test Container',
      locationId: 'loc-1',
      colorLabel: 'blue',
      createdAt: new Date().toISOString()
    })

    // Navigate to container detail page - uses getContainer which fetches by ID
    await page.goto('/containers/con-1')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-app-bar-title')).toContainText('Test Container')

    // Click Add Item button (shown in empty state)
    await page.locator('button:has-text("Add Item")').click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    // Fill item form
    await page.locator('.v-dialog .v-text-field input').first().fill('Power Drill')
    await page.locator('.v-dialog .v-textarea textarea').fill('Cordless 18V drill')

    // Submit
    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify item appears
    await expect(page.locator('text=Power Drill')).toBeVisible()
  })

  test('should add tags to item', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate location and container
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-1',
      name: 'Test Container',
      locationId: 'loc-1',
      createdAt: new Date().toISOString()
    })

    await page.goto('/containers/con-1')
    await page.waitForLoadState('networkidle')

    // Create an item with tags
    await page.locator('button:has-text("Add Item")').click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    await page.locator('.v-dialog .v-text-field input').first().fill('Tagged Item')

    // Add tags via combobox
    const tagInput = page.locator('.v-dialog .v-combobox input')
    await tagInput.fill('tools')
    await tagInput.press('Enter')
    await tagInput.fill('power')
    await tagInput.press('Enter')

    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify item created
    await expect(page.locator('text=Tagged Item')).toBeVisible()
  })

  test('should edit item details', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate with existing item
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-1',
      name: 'Test Container',
      locationId: 'loc-1',
      createdAt: new Date().toISOString()
    })
    mockStore.items.push({
      id: 'item-edit',
      title: 'Original Item',
      containerId: 'con-1',
      tags: [],
      createdAt: new Date().toISOString()
    })

    await page.goto('/containers/con-1')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-card-title:has-text("Original Item")')).toBeVisible()

    // Edit the item - ItemCard has edit button first in v-card-actions
    await page.locator('.v-card:has-text("Original Item") .v-card-actions button').first().click()
    await page.waitForSelector('.v-dialog', { state: 'visible' })

    // Update title and description
    await page.locator('.v-dialog .v-text-field input').first().fill('Updated Item')
    await page.locator('.v-dialog .v-textarea textarea').fill('New description')
    await page.locator('.v-dialog button:has-text("Save")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify update
    await expect(page.locator('.v-card-title:has-text("Updated Item")')).toBeVisible()
  })

  test('should delete item with confirmation', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate with existing item
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-1',
      name: 'Test Container',
      locationId: 'loc-1',
      createdAt: new Date().toISOString()
    })
    mockStore.items.push({
      id: 'item-delete',
      title: 'Item to Delete',
      containerId: 'con-1',
      tags: [],
      createdAt: new Date().toISOString()
    })

    await page.goto('/containers/con-1')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.v-card-title:has-text("Item to Delete")')).toBeVisible()

    // Click delete button on the item card (last button in card-actions)
    await page.locator('.v-card:has-text("Item to Delete") .v-card-actions button').last().click()

    // Confirm deletion
    await page.waitForSelector('.v-dialog:has-text("Delete Item")', { state: 'visible' })
    await page.locator('.v-dialog button:has-text("Delete")').click()
    await page.waitForSelector('.v-dialog', { state: 'hidden' })

    // Verify removed
    await expect(page.locator('.v-card-title:has-text("Item to Delete")')).not.toBeVisible()
  })

  test('should show empty state when no items', async ({ authenticatedPage, mockStore }) => {
    const page = authenticatedPage

    // Pre-populate location and container, but no items
    mockStore.locations.push({
      id: 'loc-1',
      name: 'Test Location',
      createdAt: new Date().toISOString()
    })
    mockStore.containers.push({
      id: 'con-1',
      name: 'Test Container',
      locationId: 'loc-1',
      createdAt: new Date().toISOString()
    })

    await page.goto('/containers/con-1')
    await page.waitForLoadState('networkidle')

    // Should show empty state
    await expect(page.locator('text=No items yet')).toBeVisible()
  })
})
