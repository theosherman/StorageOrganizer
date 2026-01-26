<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useSearch } from '../composables/useSearch'
import { useLocations } from '../composables/useLocations'
import { useContainers } from '../composables/useContainers'
import { useItems } from '../composables/useItems'

const { searchQuery, selectedLocationId, selectedContainerId, selectedTags } = useSearch()
const { locations, fetchLocations } = useLocations()
const { containers, fetchContainers } = useContainers()
const { items, fetchItems } = useItems()

// Filter containers by selected location
const filteredContainers = computed(() => {
  if (!selectedLocationId.value) return containers.value
  return containers.value.filter(c => c.locationId === selectedLocationId.value)
})

// Extract unique tags from all items (MVP: loads all items once)
// NOTE: Known limitation - fetches all user items to extract tags.
// Acceptable for MVP with small datasets. Optimize with /api/tags endpoint if needed.
const availableTags = computed(() => {
  const tagSet = new Set<string>()
  items.value.forEach(item => item.tags?.forEach(t => tagSet.add(t)))
  return Array.from(tagSet).sort()
})

onMounted(() => {
  fetchLocations()
  fetchContainers()
  fetchItems() // Populates tag options
})
</script>

<template lang="pug">
v-card.mb-4(variant="outlined")
  v-card-text
    v-row
      v-col(cols="12" md="6")
        v-text-field(
          v-model="searchQuery"
          prepend-inner-icon="mdi-magnify"
          label="Search items"
          clearable
          variant="outlined"
          density="compact"
          hide-details
        )
      v-col(cols="12" sm="4" md="2")
        v-select(
          v-model="selectedLocationId"
          :items="locations"
          item-title="name"
          item-value="id"
          clearable
          label="Location"
          variant="outlined"
          density="compact"
          hide-details
        )
      v-col(cols="12" sm="4" md="2")
        v-select(
          v-model="selectedContainerId"
          :items="filteredContainers"
          item-title="name"
          item-value="id"
          clearable
          label="Container"
          variant="outlined"
          density="compact"
          hide-details
        )
      v-col(cols="12" sm="4" md="2")
        v-select(
          v-model="selectedTags"
          :items="availableTags"
          multiple
          chips
          closable-chips
          label="Tags"
          variant="outlined"
          density="compact"
          hide-details
        )
</template>
