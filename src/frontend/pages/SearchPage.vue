<script setup lang="ts">
import { useRouter } from 'vue-router'
import { mdiAccount, mdiMagnify, mdiMagnifyClose } from '@mdi/js'
import { useAuth } from '../composables/useAuth'
import { useSearch } from '../composables/useSearch'
import SearchBar from '../components/SearchBar.vue'

const router = useRouter()
const { user, signOut } = useAuth()
const { results, loading, error, hasSearched, clearFilters } = useSearch()

function navigateToContainer(containerId: string) {
  router.push(`/containers/${containerId}`)
}
</script>

<template lang="pug">
v-app-bar(color="primary")
  v-app-bar-title Search
  v-spacer
  v-menu(v-if="user")
    template(#activator="{ props }")
      v-btn(v-bind="props" icon)
        v-avatar(size="32")
          v-img(v-if="user.pictureUrl" :src="user.pictureUrl")
          v-icon(v-else) {{ mdiAccount }}
    v-list
      v-list-item
        v-list-item-title {{ user.name || user.email }}
        v-list-item-subtitle {{ user.email }}
      v-divider
      v-list-item(@click="signOut")
        v-list-item-title Sign Out

v-main
  v-container
    SearchBar

    //- Loading state
    v-progress-linear(v-if="loading" indeterminate)

    //- Error state
    v-alert(v-else-if="error" type="error" variant="tonal" class="mb-4") {{ error }}

    //- Initial state (no search performed yet)
    div(v-else-if="!hasSearched")
      v-empty-state(
        :icon="mdiMagnify"
        headline="Search your items"
        text="Enter a search term or select filters to find items"
      )

    //- No results state
    div(v-else-if="results.length === 0")
      v-empty-state(
        :icon="mdiMagnifyClose"
        headline="No results found"
        text="Try different keywords or adjust your filters"
      )
        template(#actions)
          v-btn(color="primary" @click="clearFilters") Clear filters

    //- Results list
    v-list(v-else)
      v-list-item(
        v-for="result in results"
        :key="result.id"
        @click="navigateToContainer(result.containerId)"
      )
        template(#prepend)
          v-avatar(v-if="result.containerColorLabel" :color="result.containerColorLabel") {{ result.containerName[0] }}
          v-avatar(v-else color="grey-lighten-1") {{ result.containerName[0] }}
        v-list-item-title {{ result.title }}
        v-list-item-subtitle in {{ result.containerName }} at {{ result.locationName }}
        template(#append v-if="result.tags && result.tags.length > 0")
          v-chip-group
            v-chip(
              v-for="tag in result.tags"
              :key="tag"
              size="small"
              variant="outlined"
            ) {{ tag }}
</template>
