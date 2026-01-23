<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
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

  //- Floating Action Button for Camera Capture
  v-btn(
    v-if="showCameraFab"
    icon="mdi-camera"
    color="primary"
    size="large"
    position="fixed"
    location="bottom right"
    class="ma-4"
    to="/capture"
  )
</template>
