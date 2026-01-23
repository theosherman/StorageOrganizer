import { ref } from 'vue'
import { api } from '../api/client'

interface Location {
  id: string
  userId: string
  name: string
  description?: string
  createdAt: string
  updatedAt: string
}

const locations = ref<Location[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

export function useLocations() {
  async function fetchLocations() {
    loading.value = true
    error.value = null
    try {
      locations.value = await api<Location[]>('/api/locations')
    } catch (e: any) {
      error.value = e.message || 'Failed to fetch locations'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function createLocation(data: { name: string; description?: string }) {
    loading.value = true
    error.value = null
    try {
      const location = await api<Location>('/api/locations', { method: 'POST', body: data })
      locations.value.push(location)
      return location
    } catch (e: any) {
      error.value = e.message || 'Failed to create location'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function updateLocation(id: string, data: { name?: string; description?: string }) {
    loading.value = true
    error.value = null
    try {
      const location = await api<Location>(`/api/locations/${id}`, { method: 'PATCH', body: data })
      const idx = locations.value.findIndex(l => l.id === id)
      if (idx !== -1) locations.value[idx] = location
      return location
    } catch (e: any) {
      error.value = e.message || 'Failed to update location'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function deleteLocation(id: string) {
    loading.value = true
    error.value = null
    try {
      await api(`/api/locations/${id}`, { method: 'DELETE' })
      locations.value = locations.value.filter(l => l.id !== id)
    } catch (e: any) {
      error.value = e.message || 'Failed to delete location'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function getLocationStats(id: string): Promise<number> {
    try {
      const stats = await api<{ containerCount: number }>(`/api/locations/${id}/stats`)
      return stats.containerCount
    } catch (e: any) {
      error.value = e.message || 'Failed to fetch location stats'
      throw e
    }
  }

  return { locations, loading, error, fetchLocations, createLocation, updateLocation, deleteLocation, getLocationStats }
}
