import { ref } from 'vue'
import { api } from '../api/client'

interface ItemImage {
  id: string
  itemId: string
  imageKey: string
  order: number
  createdAt: string
}

interface Item {
  id: string
  userId: string
  containerId: string
  title: string
  description?: string
  tags: string[]
  createdAt: string
  updatedAt: string
  images?: ItemImage[]
}

const items = ref<Item[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

export function useItems() {
  async function fetchItems(containerId?: string) {
    loading.value = true
    error.value = null
    try {
      const url = containerId ? `/api/items?containerId=${containerId}` : '/api/items'
      items.value = await api<Item[]>(url)
    } catch (e: any) {
      error.value = e.message || 'Failed to fetch items'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function createItem(data: { containerId: string; title: string; description?: string; tags?: string[] }) {
    loading.value = true
    error.value = null
    try {
      const item = await api<Item>('/api/items', { method: 'POST', body: data })
      items.value.push(item)
      return item
    } catch (e: any) {
      error.value = e.message || 'Failed to create item'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function updateItem(id: string, data: { title?: string; description?: string; tags?: string[] }) {
    loading.value = true
    error.value = null
    try {
      const item = await api<Item>(`/api/items/${id}`, { method: 'PATCH', body: data })
      const idx = items.value.findIndex(i => i.id === id)
      if (idx !== -1) items.value[idx] = item
      return item
    } catch (e: any) {
      error.value = e.message || 'Failed to update item'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function deleteItem(id: string) {
    loading.value = true
    error.value = null
    try {
      await api(`/api/items/${id}`, { method: 'DELETE' })
      items.value = items.value.filter(i => i.id !== id)
    } catch (e: any) {
      error.value = e.message || 'Failed to delete item'
      throw e
    } finally {
      loading.value = false
    }
  }

  return { items, loading, error, fetchItems, createItem, updateItem, deleteItem }
}
