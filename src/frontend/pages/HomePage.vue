<template lang="pug">
v-app-bar(color="primary")
  v-app-bar-title StorageOrganizer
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
    v-row(justify="center")
      v-col(cols="12" sm="8" md="6" class="text-center")
        h1.text-h4.mb-4 Welcome, {{ user?.name || 'User' }}!
        p.text-body-1.text-medium-emphasis Phase 1 complete. Auth is working.
</template>

<script setup lang="ts">
import { mdiAccount } from '@mdi/js'
import { useAuth } from '../composables/useAuth'
const { user, signOut } = useAuth()
</script>
