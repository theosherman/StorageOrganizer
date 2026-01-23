<script setup lang="ts">
import { mdiPencil, mdiDelete } from '@mdi/js'

interface Props {
  title: string
  description?: string
  tags: string[]
}

defineProps<Props>()

const emit = defineEmits<{
  edit: []
  delete: []
}>()
</script>

<template lang="pug">
v-card(variant="outlined" class="mb-3")
  v-card-title {{ title }}
  v-card-text
    p(v-if="description" class="text-body-2 mb-2") {{ description }}
    div(v-if="tags.length")
      v-chip(v-for="tag in tags" :key="tag" size="small" class="mr-1 mb-1") {{ tag }}
  v-card-actions
    v-spacer
    v-btn(icon size="small" @click="emit('edit')")
      v-icon(size="20") {{ mdiPencil }}
    v-btn(icon size="small" @click="emit('delete')")
      v-icon(size="20") {{ mdiDelete }}
</template>
