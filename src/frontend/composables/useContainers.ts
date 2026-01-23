import { ref } from 'vue'
import { api } from '../api/client'

interface Container {
  id: string
  userId: string
  locationId: string
  name: string
  description?: string
  photoKey?: string
  colorLabel?: string
  createdAt: string
  updatedAt: string
}

const containers = ref<Container[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

export function useContainers() {
  async function fetchContainers(locationId?: string) {
    loading.value = true
    error.value = null
    try {
      const url = locationId ? `/api/containers?locationId=${locationId}` : '/api/containers'
      containers.value = await api<Container[]>(url)
    } catch (e: any) {
      error.value = e.message || 'Failed to fetch containers'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function getContainer(id: string): Promise<Container> {
    loading.value = true
    error.value = null
    try {
      return await api<Container>(`/api/containers/${id}`)
    } catch (e: any) {
      error.value = e.message || 'Failed to fetch container'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function createContainer(data: { locationId: string; name: string; description?: string; photoKey?: string; colorLabel?: string }) {
    loading.value = true
    error.value = null
    try {
      const container = await api<Container>('/api/containers', { method: 'POST', body: data })
      containers.value.push(container)
      return container
    } catch (e: any) {
      error.value = e.message || 'Failed to create container'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function updateContainer(id: string, data: { name?: string; description?: string; photoKey?: string; colorLabel?: string }) {
    loading.value = true
    error.value = null
    try {
      const container = await api<Container>(`/api/containers/${id}`, { method: 'PATCH', body: data })
      const idx = containers.value.findIndex(c => c.id === id)
      if (idx !== -1) containers.value[idx] = container
      return container
    } catch (e: any) {
      error.value = e.message || 'Failed to update container'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function deleteContainer(id: string) {
    loading.value = true
    error.value = null
    try {
      await api(`/api/containers/${id}`, { method: 'DELETE' })
      containers.value = containers.value.filter(c => c.id !== id)
    } catch (e: any) {
      error.value = e.message || 'Failed to delete container'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function getContainerStats(id: string): Promise<number> {
    try {
      const stats = await api<{ itemCount: number }>(`/api/containers/${id}/stats`)
      return stats.itemCount
    } catch (e: any) {
      error.value = e.message || 'Failed to fetch container stats'
      throw e
    }
  }

  return { containers, loading, error, fetchContainers, getContainer, createContainer, updateContainer, deleteContainer, getContainerStats }
}
