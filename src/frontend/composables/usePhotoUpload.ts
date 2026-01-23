import { ref } from 'vue'
import imageCompression from 'browser-image-compression'
import { api } from '../api/client'
import type { PresignedUrlResponse } from '@shared/types'

export function usePhotoUpload() {
  const uploading = ref(false)
  const progress = ref(0)
  const error = ref<string | null>(null)

  async function uploadPhoto(photo: Blob, itemId: string): Promise<string | null> {
    uploading.value = true
    progress.value = 0
    error.value = null

    try {
      // Step 1: Compress image with EXIF orientation correction
      const compressed = await imageCompression(photo as File, {
        maxSizeMB: 2,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
        preserveExif: false, // Strip GPS and camera metadata for privacy
        fileType: 'image/jpeg'
      })

      progress.value = 25

      // Step 2: Get presigned URL from backend
      const { uploadUrl, r2Key } = await api<PresignedUrlResponse>('/api/photos/presigned-url', {
        method: 'POST',
        body: { itemId, mimeType: compressed.type }
      })

      progress.value = 35

      // Step 3: Upload to R2 via presigned URL with XHR for progress tracking
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()

        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            // Map upload progress from 35% to 100%
            progress.value = 35 + Math.round((e.loaded / e.total) * 65)
          }
        })

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve()
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`))
          }
        })

        xhr.addEventListener('error', () => {
          reject(new Error('Network error during upload'))
        })

        xhr.addEventListener('abort', () => {
          reject(new Error('Upload cancelled'))
        })

        xhr.open('PUT', uploadUrl)
        xhr.setRequestHeader('Content-Type', compressed.type)
        xhr.send(compressed)
      })

      progress.value = 100
      uploading.value = false
      return r2Key
    } catch (err: any) {
      error.value = err.message || 'Upload failed'
      uploading.value = false
      progress.value = 0
      return null
    }
  }

  return {
    uploading,
    progress,
    error,
    uploadPhoto
  }
}
