import { ref, onUnmounted } from 'vue'

export function useCamera() {
  const stream = ref<MediaStream | null>(null)
  const error = ref<string | null>(null)
  const isActive = ref(false)

  async function startCamera() {
    error.value = null

    // Check for secure context (HTTPS or localhost)
    if (!window.isSecureContext) {
      error.value = 'Camera requires HTTPS or localhost'
      return
    }

    // Check for getUserMedia support
    if (!navigator.mediaDevices?.getUserMedia) {
      error.value = 'Camera not supported in this browser'
      return
    }

    try {
      // Request rear camera with high resolution
      stream.value = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' }, // Prefer rear camera
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      })
      isActive.value = true
    } catch (err: any) {
      // Provide user-friendly error messages
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        error.value = 'Camera permission denied. Please allow camera access in your browser settings.'
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        error.value = 'No camera found on this device.'
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        error.value = 'Camera is already in use by another application.'
      } else if (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError') {
        error.value = 'Camera does not meet requirements. Trying fallback...'
        // Retry with minimal constraints
        try {
          stream.value = await navigator.mediaDevices.getUserMedia({ video: true })
          isActive.value = true
          error.value = null
        } catch {
          error.value = 'Unable to start camera.'
        }
      } else {
        error.value = `Camera error: ${err.message || 'Unknown error'}`
      }
    }
  }

  function stopCamera() {
    if (stream.value) {
      stream.value.getTracks().forEach(track => track.stop())
      stream.value = null
    }
    isActive.value = false
  }

  async function capturePhoto(): Promise<Blob | null> {
    if (!stream.value) {
      error.value = 'Camera not active'
      return null
    }

    try {
      // Create video element to capture frame
      const video = document.createElement('video')
      video.srcObject = stream.value
      video.playsInline = true
      await video.play()

      // Wait for video to be ready
      await new Promise(resolve => {
        video.onloadedmetadata = resolve
      })

      // Create canvas and capture frame
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')

      if (!ctx) {
        error.value = 'Canvas context not available'
        return null
      }

      ctx.drawImage(video, 0, 0)

      // Convert to Blob efficiently
      return new Promise((resolve) => {
        canvas.toBlob((blob) => {
          resolve(blob)
        }, 'image/jpeg', 0.95) // High quality JPEG
      })
    } catch (err: any) {
      error.value = `Capture failed: ${err.message}`
      return null
    }
  }

  // Auto-cleanup on unmount
  onUnmounted(() => {
    stopCamera()
  })

  return {
    stream,
    error,
    isActive,
    startCamera,
    stopCamera,
    capturePhoto
  }
}
