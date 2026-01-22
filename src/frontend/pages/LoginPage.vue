<template lang="pug">
v-main
  v-container.fill-height
    v-row(justify="center" align="center")
      v-col(cols="12" sm="8" md="4")
        v-card(elevation="8")
          v-card-title.text-h4.text-center.py-6 StorageOrganizer
          v-card-text.text-center.pb-6
            p.text-body-1.mb-6 Find what you have before buying another one
            v-btn(color="primary" size="large" @click="signIn")
              v-icon.mr-2 {{ mdiGoogle }}
              | Sign in with Google
</template>

<script setup lang="ts">
import { mdiGoogle } from '@mdi/js'
import { useAuth } from '../composables/useAuth'
const { signIn } = useAuth()
</script>
