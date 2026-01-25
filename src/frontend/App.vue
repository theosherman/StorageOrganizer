<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { mdiCamera } from '@mdi/js'
import { useAuth } from './composables/useAuth'

const route = useRoute()
const { isAuthenticated } = useAuth()

// Show camera FAB on all authenticated pages except capture page itself
const showCameraFab = computed(() => {
  return isAuthenticated.value && route.name !== 'capture' && route.name !== 'login'
})
</script>

<template lang="pug">
v-app
  router-view

  //- Floating Action Button for Camera Capture (offset above page FABs)
  v-btn(
    v-if="showCameraFab"
    :icon="mdiCamera"
    color="secondary"
    size="large"
    position="fixed"
    style="bottom: 88px; right: 16px"
    to="/capture"
  )
</template>
