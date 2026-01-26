<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useCamera } from '../composables/useCamera'

const emit = defineEmits<{
  captured: [blob: Blob]
}>()

const { stream, error, isActive, startCamera, stopCamera, capturePhoto } = useCamera()
const videoRef = ref<HTMLVideoElement | null>(null)

// Connect stream to video element when available
watch(stream, (newStream) => {
  if (videoRef.value && newStream) {
    videoRef.value.srcObject = newStream
  }
})

// Auto-start camera on mount
onMounted(async () => {
  await startCamera()
})

async function handleCapture() {
  if (!videoRef.value) return
  const blob = await capturePhoto(videoRef.value)
  if (blob) {
    emit('captured', blob)
  }
}

async function retry() {
  await startCamera()
}
</script>

<template lang="pug">
v-card
  v-card-text
    .camera-container(v-if="!error")
      video.camera-preview(
        ref="videoRef"
        autoplay
        playsinline
        muted
      )
      v-btn(
        v-if="isActive"
        icon="mdi-camera"
        color="primary"
        size="x-large"
        class="capture-button"
        @click="handleCapture"
      )

    v-alert(
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-4"
    ) {{ error }}
      template(v-slot:append)
        v-btn(
          variant="text"
          @click="retry"
        ) Retry
</template>

<style scoped>
.camera-container {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: #000;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.camera-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.capture-button {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
}
</style>
