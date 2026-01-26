import { ref, watch, computed } from 'vue'
import { refDebounced } from '@vueuse/core'
import { api } from '../api/client'

// Types for search results (matches backend response)
interface SearchResult {
  id: string
  title: string
  description?: string
  tags: string[]
  createdAt: string
  containerId: string
  containerName: string
  containerColorLabel?: string
  locationId: string
  locationName: string
}

// Module-level state (shared across components)
const searchQuery = ref('')
const searchDebounced = refDebounced(searchQuery, 300)
const selectedLocationId = ref<string | null>(null)
const selectedContainerId = ref<string | null>(null)
const selectedTags = ref<string[]>([])
const results = ref<SearchResult[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const hasSearched = ref(false)  // Track if user has performed a search

export function useSearch() {
  const hasFilters = computed(() =>
    !!searchQuery.value || !!selectedLocationId.value || !!selectedContainerId.value || selectedTags.value.length > 0
  )

  async function search() {
    if (!hasFilters.value) {
      results.value = []
      hasSearched.value = false
      return
    }

    loading.value = true
    error.value = null
    hasSearched.value = true

    try {
      const params = new URLSearchParams()
      if (searchDebounced.value) params.set('q', searchDebounced.value)
      if (selectedLocationId.value) params.set('locationId', selectedLocationId.value)
      if (selectedContainerId.value) params.set('containerId', selectedContainerId.value)
      selectedTags.value.forEach(tag => params.append('tags', tag))

      results.value = await api<SearchResult[]>(`/api/search?${params}`)
    } catch (e: any) {
      error.value = e.message || 'Search failed'
      results.value = []
    } finally {
      loading.value = false
    }
  }

  function clearFilters() {
    searchQuery.value = ''
    selectedLocationId.value = null
    selectedContainerId.value = null
    selectedTags.value = []
    results.value = []
    hasSearched.value = false
  }

  // Auto-search when debounced query or filters change
  watch([searchDebounced, selectedLocationId, selectedContainerId, selectedTags], () => {
    search()
  }, { deep: true })

  return {
    searchQuery,
    selectedLocationId,
    selectedContainerId,
    selectedTags,
    results,
    loading,
    error,
    hasSearched,
    hasFilters,
    search,
    clearFilters
  }
}
