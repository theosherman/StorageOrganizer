import { ref } from 'vue'
import imageCompression from 'browser-image-compression'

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

      // Step 2: Upload directly to worker with XHR for progress tracking
      const r2Key = await new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest()

        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            // Map upload progress from 25% to 100%
            progress.value = 25 + Math.round((e.loaded / e.total) * 75)
          }
        })

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const response = JSON.parse(xhr.responseText)
              resolve(response.r2Key)
            } catch {
              reject(new Error('Invalid response from server'))
            }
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

        xhr.open('POST', `/api/photos/upload/${itemId}`)
        xhr.setRequestHeader('Content-Type', compressed.type)
        xhr.withCredentials = true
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
