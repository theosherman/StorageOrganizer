<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import CameraCapture from '../components/CameraCapture.vue'
import PhotoPreviewList from '../components/PhotoPreviewList.vue'
import ContainerCombobox from '../components/ContainerCombobox.vue'
import { useItems } from '../composables/useItems'
import { usePhotoUpload } from '../composables/usePhotoUpload'
import { useLastUsedContainer } from '../composables/useLastUsedContainer'
import type { PhotoItem } from '../components/PhotoPreviewList.vue'

const router = useRouter()
const route = useRoute()

// Mode: 'camera' for capturing, 'preview' for saving
const mode = ref<'camera' | 'preview'>('camera')

// Photos state
const photos = ref<PhotoItem[]>([])
const captureCount = ref(0)

// Form state
const title = ref('')
const selectedContainerId = ref<string | null>(null)
const saving = ref(false)

// Get locationId from query param (for container creation)
const locationId = computed(() => route.query.locationId as string | undefined)

// Composables
const { createItem } = useItems()
const { uploadPhoto } = usePhotoUpload()
const { lastUsedContainerId, setLastUsedContainer } = useLastUsedContainer()

// Initialize container selection from last used
if (lastUsedContainerId.value) {
  selectedContainerId.value = lastUsedContainerId.value
}

// Handle camera capture
function handleCaptured(blob: Blob) {
  captureCount.value++
  const id = `photo-${Date.now()}-${captureCount.value}`
  const blobUrl = URL.createObjectURL(blob)

  photos.value.push({
    id,
    blob,
    blobUrl,
    uploading: false,
    progress: 0
  })
}

// Switch to preview mode
function switchToPreview() {
  if (photos.value.length === 0) return
  mode.value = 'preview'
}

// Switch back to camera mode
function switchToCamera() {
  mode.value = 'camera'
}

// Add more photos from preview mode
function handleAddPhoto() {
  switchToCamera()
}

// Remove photo
function handleRemovePhoto(photoId: string) {
  const photoIndex = photos.value.findIndex(p => p.id === photoId)
  if (photoIndex !== -1) {
    const photo = photos.value[photoIndex]
    // Revoke blob URL to free memory
    URL.revokeObjectURL(photo.blobUrl)
    photos.value.splice(photoIndex, 1)
  }
}

// Generate timestamp-based default title
function getDefaultTitle(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  return `${month}/${day} ${hours}:${minutes}`
}

// Save item with photos
async function saveItem() {
  if (!selectedContainerId.value || photos.value.length === 0) {
    return
  }

  saving.value = true

  try {
    // Step 1: Create item in database
    const itemTitle = title.value.trim() || getDefaultTitle()
    const item = await createItem({
      containerId: selectedContainerId.value,
      title: itemTitle
    })

    // Step 2: Upload photos sequentially with progress tracking
    for (let i = 0; i < photos.value.length; i++) {
      const photo = photos.value[i]
      photo.uploading = true
      photo.progress = 0

      try {
        // uploadPhoto returns the r2Key, but we don't need to store it
        // The backend already creates the image record in D1
        const r2Key = await uploadPhoto(photo.blob, item.id)

        if (!r2Key) {
          photo.error = 'Upload failed'
          photo.uploading = false
          continue
        }

        photo.uploading = false
        photo.progress = 100
      } catch (err: any) {
        photo.error = err.message || 'Upload failed'
        photo.uploading = false
      }
    }

    // Step 3: Save last used container
    setLastUsedContainer(selectedContainerId.value)

    // Step 4: Redirect to container detail page
    router.push({ name: 'container-detail', params: { id: selectedContainerId.value } })
  } catch (err: any) {
    console.error('Failed to save item:', err)
    // Keep user on page so they can retry
  } finally {
    saving.value = false
  }
}

// Cleanup blob URLs on unmount
onUnmounted(() => {
  photos.value.forEach(photo => {
    URL.revokeObjectURL(photo.blobUrl)
  })
})

// Computed properties
const canSave = computed(() => {
  return photos.value.length > 0 && selectedContainerId.value !== null && !saving.value
})

const saveButtonText = computed(() => {
  if (saving.value) {
    const uploadingCount = photos.value.filter(p => p.uploading).length
    const totalCount = photos.value.length
    return `Uploading ${totalCount - uploadingCount + 1}/${totalCount}...`
  }
  return 'Save Item'
})
</script>

<template lang="pug">
v-container
  v-row
    v-col(cols="12")
      //- Camera Mode
      div(v-if="mode === 'camera'")
        CameraCapture(@captured="handleCaptured")

        v-card.mt-4(v-if="photos.length > 0")
          v-card-text
            v-alert(type="success" variant="tonal")
              | {{ photos.length }} photo(s) captured
            v-btn(
              block
              color="primary"
              variant="flat"
              @click="switchToPreview"
            ) Done - Review & Save

      //- Preview/Save Mode
      div(v-else)
        v-card
          v-card-title Save Item
          v-card-text
            v-text-field(
              v-model="title"
              label="Title (optional)"
              :placeholder="getDefaultTitle()"
              hint="Leave empty for timestamp"
              persistent-hint
              class="mb-4"
            )

            ContainerCombobox(
              v-model="selectedContainerId"
              :location-id="locationId"
              label="Container"
              class="mb-4"
            )

            PhotoPreviewList(
              :photos="photos"
              @add="handleAddPhoto"
              @remove="handleRemovePhoto"
            )

          v-card-actions
            v-btn(
              variant="text"
              @click="switchToCamera"
              :disabled="saving"
            ) Back
            v-spacer
            v-btn(
              color="primary"
              variant="flat"
              :disabled="!canSave"
              :loading="saving"
              @click="saveItem"
            ) {{ saveButtonText }}
</template>
