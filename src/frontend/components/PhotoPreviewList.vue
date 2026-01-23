<script setup lang="ts">
import { computed } from 'vue'

export interface PhotoItem {
  id: string
  blob: Blob
  blobUrl: string
  uploading?: boolean
  progress?: number
  error?: string
}

interface Props {
  photos: PhotoItem[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  add: []
  remove: [id: string]
}>()

const photoCount = computed(() => props.photos.length)
</script>

<template lang="pug">
v-card
  v-card-title
    span Photos ({{ photoCount }})
    v-spacer
    v-btn(
      icon="mdi-plus"
      size="small"
      variant="text"
      @click="emit('add')"
    )

  v-card-text
    .empty-state(v-if="photoCount === 0")
      v-icon(icon="mdi-camera-outline" size="64" color="grey")
      p.text-grey.mt-2 No photos yet. Capture your first photo above.

    v-list(v-else)
      v-list-item(
        v-for="photo in photos"
        :key="photo.id"
      )
        template(v-slot:prepend)
          v-avatar(size="80" rounded)
            v-img(:src="photo.blobUrl" cover)

        v-list-item-title Photo
        v-list-item-subtitle(v-if="photo.uploading") Uploading...
        v-list-item-subtitle(v-else-if="photo.error" class="text-error") {{ photo.error }}

        template(v-slot:append)
          v-progress-circular(
            v-if="photo.uploading"
            :model-value="photo.progress || 0"
            size="32"
            color="primary"
          ) {{ photo.progress || 0 }}%
          v-btn(
            v-else
            icon="mdi-delete"
            variant="text"
            color="error"
            @click="emit('remove', photo.id)"
          )
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  text-align: center;
}
</style>
