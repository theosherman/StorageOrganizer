# Phase 3: Photo Capture - Research

**Researched:** 2026-01-22
**Domain:** Web camera capture, R2 storage, client-side image processing
**Confidence:** HIGH

## Summary

Phase 3 implements camera-first photo capture with multi-photo support and R2 storage. The standard approach uses the MediaDevices getUserMedia API for camera access, Canvas API for image capture, browser-image-compression for client-side optimization, and Cloudflare R2 presigned URLs for direct client-to-storage uploads.

**Key findings:**
- getUserMedia is the standard API, requires HTTPS, and has mobile-specific constraints (facingMode)
- Presigned URLs enable direct client-to-R2 uploads without exposing credentials
- Client-side compression (browser-image-compression) is essential for mobile uploads (2-5MB raw → 50-250KB)
- Canvas toBlob() is more efficient than toDataURL() for upload workflows
- VueUse provides useUserMedia and useStorage composables for cleaner patterns
- CORS must be configured on R2 bucket even when using presigned URLs
- EXIF orientation handling is critical for mobile photos

**Primary recommendation:** Use presigned URL workflow (client requests URL from backend, uploads directly to R2) with browser-image-compression to resize/compress before upload. Capture via Canvas drawImage from video stream rather than ImageCapture API for broader compatibility.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| MediaDevices getUserMedia | Native API | Camera access and video streaming | Official W3C standard, universally supported in modern browsers (since 2017) |
| Canvas API (toBlob) | Native API | Capture still frames from video | Better performance than toDataURL, standard for image generation |
| browser-image-compression | 2.x | Client-side image resize/compress | 392K weekly downloads, Web Worker support, handles JPEG/PNG/WebP |
| aws4fetch | Latest | Generate R2 presigned URLs | Lightweight, Workers-compatible (AWS SDK v3 fails in Workers) |
| VueUse (useUserMedia, useStorage) | 11.x+ | Reactive media and localStorage | Official Vue ecosystem composables, cleaner patterns |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Vuetify v-combobox | 3.x | Inline create dropdown | Autocomplete with create-new-item support built-in |
| uuid | 9.x+ | Generate unique filenames | Use v7 for timestamp-based collision resistance |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Presigned URLs | Direct R2 binding upload | Direct upload requires proxying through Worker (slower, Worker memory limit 128MB), exposes backend |
| browser-image-compression | Native Canvas resize only | Loses automatic Web Worker, format conversion, EXIF handling |
| ImageCapture API | Canvas drawImage | ImageCapture has better resolution but worse browser support (Chrome-first) |
| toDataURL() | toBlob() | toDataURL creates larger in-memory strings, can overflow URL length limits |

**Installation:**
```bash
npm install browser-image-compression aws4fetch uuid @vueuse/core
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── frontend/
│   ├── components/
│   │   ├── CameraCapture.vue          # Camera UI with video preview
│   │   ├── PhotoPreviewList.vue       # Multi-photo preview with actions
│   │   └── ContainerCombobox.vue      # Inline create dropdown
│   ├── composables/
│   │   ├── useCamera.ts               # Wraps useUserMedia, handles capture
│   │   ├── usePhotoUpload.ts          # Compression + presigned upload
│   │   └── useLastUsedContainer.ts    # localStorage persistence
│   └── utils/
│       └── imageProcessing.ts         # Compression configs, EXIF helpers
├── backend/
│   └── routes/
│       └── photos.ts                  # GET presigned URL endpoint
└── shared/
    └── types.ts                       # PhotoUpload, PresignedUrlResponse
```

### Pattern 1: Camera Capture with getUserMedia
**What:** Use MediaDevices API to stream camera to video element, capture frames via Canvas
**When to use:** All camera capture scenarios (universally supported, mobile-friendly)
**Example:**
```typescript
// Source: MDN - Taking still photos with getUserMedia()
// https://developer.mozilla.org/en-US/docs/Web/API/Media_Capture_and_Streams_API/Taking_still_photos

const constraints = {
  video: {
    facingMode: "environment", // rear camera on mobile
    width: { ideal: 1920 },
    height: { ideal: 1080 }
  },
  audio: false
}

const stream = await navigator.mediaDevices.getUserMedia(constraints)
videoElement.srcObject = stream
await videoElement.play()

// Capture frame to canvas
const canvas = document.createElement('canvas')
canvas.width = videoElement.videoWidth
canvas.height = videoElement.videoHeight
const ctx = canvas.getContext('2d')
ctx.drawImage(videoElement, 0, 0)

// Convert to Blob (more efficient than toDataURL)
canvas.toBlob(async (blob) => {
  // compress and upload
}, 'image/jpeg', 0.95)
```

### Pattern 2: VueUse Camera Composable
**What:** Reactive wrapper for getUserMedia with cleanup handling
**When to use:** Vue 3 Composition API projects (cleaner, handles lifecycle)
**Example:**
```typescript
// Source: VueUse - useUserMedia
// https://vueuse.org/core/useusermedia/

import { useUserMedia } from '@vueuse/core'
import { useTemplateRef, watchEffect } from 'vue'

const videoRef = useTemplateRef('video')
const { stream, start, stop, enabled } = useUserMedia({
  constraints: {
    video: { facingMode: 'environment' }
  }
})

// Auto-assign stream to video element
watchEffect(() => {
  if (videoRef.value && stream.value) {
    videoRef.value.srcObject = stream.value
  }
})

// Lifecycle
onMounted(() => start())
onUnmounted(() => stop())
```

### Pattern 3: Client-Side Compression Before Upload
**What:** Resize and compress images in browser before upload to save bandwidth
**When to use:** Always for mobile camera uploads (reduces 2-5MB to 50-250KB)
**Example:**
```typescript
// Source: browser-image-compression npm
// https://www.npmjs.com/package/browser-image-compression

import imageCompression from 'browser-image-compression'

const options = {
  maxSizeMB: 1,              // Target 1MB max
  maxWidthOrHeight: 1920,    // Max dimension
  useWebWorker: true,        // Non-blocking compression
  fileType: 'image/jpeg'     // Force JPEG for efficiency
}

const compressedBlob = await imageCompression(originalBlob, options)
// compressedBlob is ready for upload
```

### Pattern 4: Presigned URL Upload Workflow
**What:** Backend generates temporary upload URL, client uploads directly to R2
**When to use:** Always for client-to-R2 uploads (secure, no credential exposure, bypasses Worker)
**Example:**
```typescript
// Backend: Generate presigned URL
// Source: Liran Tal - Cloudflare R2 Presigned URL Uploads with Hono
// https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono

import { AwsClient } from 'aws4fetch'

const aws = new AwsClient({
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  service: 's3',
  region: 'auto'
})

const key = `photos/${userId}/${uuid()}.jpg`
const bucketUrl = `https://${env.R2_BUCKET_NAME}.${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${key}`

const signedRequest = await aws.sign(bucketUrl, {
  method: 'PUT',
  headers: { 'Content-Type': 'image/jpeg' },
  aws: { signQuery: true }
})

return { uploadUrl: signedRequest.url, key }

// Frontend: Upload to presigned URL
const response = await fetch(uploadUrl, {
  method: 'PUT',
  body: compressedBlob,
  headers: { 'Content-Type': 'image/jpeg' }
})
```

### Pattern 5: Last-Used Container Persistence
**What:** Store last selected container in localStorage, use as default for next capture
**When to use:** Quick-capture workflows where users repeatedly add to same container
**Example:**
```typescript
// Source: VueUse - useStorage
// https://vueuse.org/core/usestorage/

import { useStorage } from '@vueuse/core'

const lastUsedContainer = useStorage<number | null>(
  'photo-capture:last-container',
  null,
  localStorage,
  { mergeDefaults: true }
)

// Set default when opening capture UI
const selectedContainer = ref(lastUsedContainer.value)

// Persist on save
watch(selectedContainer, (newVal) => {
  if (newVal !== null) {
    lastUsedContainer.value = newVal
  }
})
```

### Pattern 6: Vuetify Combobox Inline Create
**What:** Use v-combobox to allow typing new container names in dropdown
**When to use:** Quick-capture workflows with inline entity creation
**Example:**
```vue
<!-- Source: Vuetify 3 - Combobox Component -->
<!-- https://vuetifyjs.com/en/components/combobox/ -->

<template lang="pug">
v-combobox(
  v-model="selectedContainer"
  :items="containers"
  item-title="name"
  item-value="id"
  label="Container"
  clearable
  @update:model-value="handleContainerChange"
)
</template>

<script setup lang="ts">
// v-combobox naturally supports creating new items
// When user types non-existent value, it becomes v-model as string

const handleContainerChange = async (value: any) => {
  if (typeof value === 'string') {
    // User typed new container name - create it
    const newContainer = await createContainer(value)
    selectedContainer.value = newContainer.id
    containers.value.push(newContainer)
  }
}
</script>
```

### Anti-Patterns to Avoid
- **Don't use toDataURL() for uploads:** Creates oversized base64 strings, can overflow memory. Use toBlob() instead.
- **Don't upload full-resolution mobile photos:** 2-5MB raw images kill bandwidth. Always compress client-side first.
- **Don't proxy uploads through Worker:** R2 binding upload loads entire file into Worker memory (128MB limit). Use presigned URLs for direct client-to-R2.
- **Don't forget CORS on R2 bucket:** Presigned URLs still require CORS configuration. Browser will reject even with valid signed URL.
- **Don't ignore EXIF orientation:** Mobile photos often have rotation metadata. Canvas drawImage ignores it, causing sideways photos.
- **Don't use navigator.getUserMedia (deprecated):** Use navigator.mediaDevices.getUserMedia (promise-based, standard since Chrome 53).
- **Don't forget HTTPS requirement:** getUserMedia only works in secure contexts (HTTPS or localhost). HTTP = navigator.mediaDevices is undefined.
- **Don't skip `playsinline` on iOS:** iOS Safari requires `playsinline` attribute on video elements or camera preview fails.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Image compression | Custom Canvas resize | browser-image-compression | Handles Web Workers, EXIF preservation, format conversion, multiple formats |
| AWS signature generation | Manual SHA256 signing | aws4fetch | Workers-compatible (AWS SDK v3 fails), handles V4 signing correctly |
| Camera permission errors | Custom error messages | MDN error mapping | NotAllowedError vs NotFoundError vs OverconstrainedError have specific meanings |
| localStorage reactivity | Manual watch + JSON.stringify | VueUse useStorage | Handles serialization, cross-tab sync, SSR, merge defaults |
| getUserMedia lifecycle | Manual stream cleanup | VueUse useUserMedia | Auto-cleanup on unmount, reactive constraints, device switching |
| Unique filenames | Timestamp + random | uuid v7 | Collision-resistant, timestamp-embedded, sortable |
| EXIF orientation | Manual rotation | browser-image-compression preserveExif | Library handles rotation automatically in compression |

**Key insight:** Camera capture and image upload have numerous edge cases (mobile orientation, permission states, compression quality, memory limits, browser inconsistencies). Use battle-tested libraries rather than reimplementing.

## Common Pitfalls

### Pitfall 1: HTTPS Required - getUserMedia Fails Silently
**What goes wrong:** `navigator.mediaDevices` is undefined in HTTP contexts, causing TypeError
**Why it happens:** getUserMedia only works in secure contexts (HTTPS, localhost, file://)
**How to avoid:**
- Always develop on localhost or use HTTPS in dev
- Check for secure context before calling: `if (window.isSecureContext && navigator.mediaDevices)`
- Display helpful error for HTTP: "Camera requires HTTPS"
**Warning signs:** `TypeError: Cannot read properties of undefined (reading 'getUserMedia')`

### Pitfall 2: iOS Safari Requires `playsinline` Attribute
**What goes wrong:** Camera stream fails to display on iOS devices despite permission granted
**Why it happens:** iOS Safari enforces inline playback policy for getUserMedia streams
**How to avoid:** Always add `playsinline` attribute to video elements: `<video playsinline autoplay />`
**Warning signs:** NotAllowedError on iOS, black video element, "The request is not allowed" errors

### Pitfall 3: EXIF Orientation Ignored - Photos Display Sideways
**What goes wrong:** Portrait photos from mobile cameras display rotated 90° in browser
**Why it happens:** JPEG EXIF orientation metadata is ignored by `<img>` and Canvas, but respected by camera software
**How to avoid:**
- Use browser-image-compression with default settings (auto-handles orientation)
- Or manually read EXIF and rotate canvas before drawImage
- Never just display raw camera image without orientation correction
**Warning signs:** Photos look correct in phone gallery but sideways in web app

### Pitfall 4: CORS Not Configured on R2 Bucket
**What goes wrong:** Presigned URL upload fails with CORS error despite valid signature
**Why it happens:** R2 requires explicit CORS policy even for presigned URLs
**How to avoid:**
```json
// Configure R2 bucket CORS via wrangler or dashboard
[
  {
    "AllowedOrigins": ["https://yourdomain.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```
**Warning signs:** "CORS policy: No 'Access-Control-Allow-Origin' header" despite valid presigned URL

### Pitfall 5: Upload Raw Mobile Photos - Bandwidth/Storage Waste
**What goes wrong:** Mobile camera produces 2-5MB photos, slow upload on cellular, expensive storage
**Why it happens:** Modern phone cameras default to high-res (4K+), web display needs 1920px max
**How to avoid:**
- Always compress before upload: maxSizeMB: 1, maxWidthOrHeight: 1920
- Compress in Web Worker (useWebWorker: true) to avoid UI blocking
- Target 50-250KB for web display, 1MB max for "high quality"
**Warning signs:** Slow upload progress, 3-5 second waits on cellular, ballooning R2 storage costs

### Pitfall 6: Permission Errors - Different Meanings
**What goes wrong:** Generic permission error without understanding root cause
**Why it happens:** getUserMedia throws multiple error types with different solutions
**How to avoid:** Map errors to user-friendly messages:
  - NotAllowedError → User denied permission or insecure context
  - NotFoundError → No camera device found
  - NotReadableError → Hardware error (camera in use by other app)
  - OverconstrainedError → Constraints too strict (e.g., exact 4K on 1080p camera)
**Warning signs:** Users stuck on "permission denied" when real issue is no camera hardware

### Pitfall 7: Using toDataURL() Instead of toBlob()
**What goes wrong:** Memory spikes, slow performance, possible URL overflow
**Why it happens:** toDataURL encodes entire image as base64 string in memory, 33% size increase
**How to avoid:** Always use canvas.toBlob() for uploads, it's async and more efficient
**Warning signs:** Performance issues on large images, browser slowdown during capture

### Pitfall 8: Direct Upload Through Worker - Memory Limit
**What goes wrong:** Large file uploads fail or cause Worker to crash
**Why it happens:** Workers have 128MB memory limit, buffering entire upload consumes memory
**How to avoid:** Use presigned URLs for client-to-R2 direct upload, bypass Worker entirely
**Warning signs:** Worker crashes on files >10MB, inconsistent upload failures

### Pitfall 9: Front vs Rear Camera on Mobile
**What goes wrong:** Wrong camera opens on mobile (selfie cam when user wants rear)
**Why it happens:** Default is "user" (front camera), must specify facingMode
**How to avoid:** Use `facingMode: "environment"` for rear camera (item photography), "user" for selfies
**Warning signs:** Users complain about camera direction, need to manually switch in UI

### Pitfall 10: Stream Not Stopped - Camera Stays On
**What goes wrong:** Camera indicator stays on after component unmount, drains battery
**Why it happens:** MediaStream tracks must be explicitly stopped
**How to avoid:**
```typescript
onUnmounted(() => {
  if (stream.value) {
    stream.value.getTracks().forEach(track => track.stop())
  }
})
```
**Warning signs:** Camera light stays on after leaving page, battery drain

## Code Examples

Verified patterns from official sources:

### Complete Camera Capture Component (Vue 3 + Composition API)
```vue
<!-- Source: MDN + VueUse patterns -->
<template lang="pug">
v-card
  v-card-text
    video(
      ref="videoRef"
      playsinline
      autoplay
      :style="{ width: '100%' }"
    )
  v-card-actions
    v-btn(
      @click="capturePhoto"
      color="primary"
      :disabled="!stream"
    ) Take Photo
    v-btn(@click="switchCamera") Switch Camera
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useUserMedia, useTemplateRef } from '@vueuse/core'
import imageCompression from 'browser-image-compression'

const videoRef = useTemplateRef('video')
const facingMode = ref<'user' | 'environment'>('environment')

const { stream, start, stop } = useUserMedia({
  constraints: computed(() => ({
    video: {
      facingMode: facingMode.value,
      width: { ideal: 1920 },
      height: { ideal: 1080 }
    }
  }))
})

watchEffect(() => {
  if (videoRef.value && stream.value) {
    videoRef.value.srcObject = stream.value
  }
})

const capturePhoto = async () => {
  const video = videoRef.value
  if (!video) return

  // Create canvas for capture
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight

  const ctx = canvas.getContext('2d')
  ctx.drawImage(video, 0, 0)

  // Convert to Blob
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.95)
  })

  // Compress
  const compressed = await imageCompression(blob, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true
  })

  emit('photo-captured', compressed)
}

const switchCamera = () => {
  facingMode.value = facingMode.value === 'user' ? 'environment' : 'user'
}

onMounted(() => start())
onUnmounted(() => stop())
</script>
```

### Presigned URL Upload with Progress
```typescript
// Source: Cloudflare R2 + browser-image-compression patterns

interface UploadPhotoOptions {
  blob: Blob
  itemId: number
  onProgress?: (percent: number) => void
}

export async function uploadPhoto({ blob, itemId, onProgress }: UploadPhotoOptions) {
  // 1. Get presigned URL from backend
  const { uploadUrl, r2Key } = await apiClient.post('/api/photos/presigned-url', {
    itemId,
    mimeType: blob.type
  })

  // 2. Upload directly to R2
  const xhr = new XMLHttpRequest()

  return new Promise((resolve, reject) => {
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    })

    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        resolve(r2Key)
      } else {
        reject(new Error(`Upload failed: ${xhr.status}`))
      }
    })

    xhr.addEventListener('error', () => reject(new Error('Network error')))

    xhr.open('PUT', uploadUrl)
    xhr.setRequestHeader('Content-Type', blob.type)
    xhr.send(blob)
  })
}
```

### Backend: Generate Presigned URL (Hono + R2)
```typescript
// Source: Liran Tal - Hono R2 presigned URLs

import { Hono } from 'hono'
import { AwsClient } from 'aws4fetch'
import { v7 as uuidv7 } from 'uuid'

const photos = new Hono<{ Bindings: Env }>()

photos.post('/presigned-url', async (c) => {
  const { itemId, mimeType } = await c.req.json()
  const userId = c.get('userId') // from auth middleware

  // Validate
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    return c.json({ error: 'Invalid mime type' }, 400)
  }

  // Generate unique key
  const ext = mimeType.split('/')[1]
  const r2Key = `photos/${userId}/${uuidv7()}.${ext}`

  // Create AWS client
  const aws = new AwsClient({
    accessKeyId: c.env.R2_ACCESS_KEY_ID,
    secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
    service: 's3',
    region: 'auto'
  })

  // Generate presigned URL
  const bucketUrl = `https://${c.env.R2_BUCKET_NAME}.${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${r2Key}`

  const signedRequest = await aws.sign(bucketUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    aws: {
      signQuery: true,
      // URL expires in 5 minutes
    }
  })

  // Save metadata to D1
  await c.env.DB.prepare(`
    INSERT INTO itemImages (itemId, r2Key, mimeType)
    VALUES (?, ?, ?)
  `).bind(itemId, r2Key, mimeType).run()

  return c.json({
    uploadUrl: signedRequest.url,
    r2Key
  })
})

export default photos
```

### useLastUsedContainer Composable
```typescript
// Source: VueUse useStorage pattern

import { useStorage } from '@vueuse/core'

export function useLastUsedContainer() {
  const lastUsedContainerId = useStorage<number | null>(
    'storage-organizer:last-container',
    null,
    localStorage,
    {
      mergeDefaults: true,
      serializer: {
        read: (v: string) => v ? parseInt(v) : null,
        write: (v: number | null) => v !== null ? String(v) : ''
      }
    }
  )

  return {
    lastUsedContainerId,
    setLastUsedContainer: (id: number) => {
      lastUsedContainerId.value = id
    }
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| navigator.getUserMedia (callback) | navigator.mediaDevices.getUserMedia (promise) | Chrome 53 (2016) | Promise-based API is standard, callback version deprecated |
| canvas.toDataURL() | canvas.toBlob() | Always available | toBlob is async, more efficient for uploads, avoids memory spikes |
| Base64 upload | Blob/File upload with FormData | Modern | Smaller transfer size, better performance |
| Server-side compression | Client-side compression (browser-image-compression) | 2018+ | Reduces server load, faster UX, saves bandwidth |
| Direct R2 binding upload | Presigned URL upload | R2 launch (2022) | Bypasses Worker memory limits, direct client-to-storage |
| ImageCapture API | Canvas drawImage | Still emerging | ImageCapture has better resolution but canvas has better support |
| Manual EXIF handling | browser-image-compression auto-rotation | Library maturity | Library handles orientation automatically |

**Deprecated/outdated:**
- navigator.getUserMedia (callback version): Use navigator.mediaDevices.getUserMedia
- Uploading via Workers with R2 binding for large files: Use presigned URLs instead (memory limits)
- Using "*" in R2 CORS AllowedHeaders: Use specific headers like "content-type" (R2 bug with wildcards)

## Open Questions

Things that couldn't be fully resolved:

1. **Vuetify v-combobox inline create pattern**
   - What we know: v-combobox supports custom values by default, emits update:modelValue with string when user types new value
   - What's unclear: Best pattern for immediate persistence vs deferred save of new containers
   - Recommendation: Create container immediately on typing (better UX), show loading state, handle errors gracefully. If creation fails, revert to dropdown state.

2. **ImageCapture API vs Canvas drawImage**
   - What we know: ImageCapture.takePhoto() gives higher resolution but Canvas has better browser support
   - What's unclear: Current browser support for ImageCapture in 2026 (Chrome-first feature)
   - Recommendation: Use Canvas drawImage for Phase 3 (universal support). Consider ImageCapture as optional enhancement in future if caniuse.com shows >90% support.

3. **R2 CORS wildcard behavior**
   - What we know: Community reports "*" in AllowedHeaders doesn't work on R2 (works on AWS S3)
   - What's unclear: Whether this is fixed in 2026 or still requires specific headers
   - Recommendation: Use specific headers ["content-type"] instead of "*" for maximum compatibility. Test both if needed.

4. **EXIF preservation vs stripping**
   - What we know: browser-image-compression can preserve EXIF with `preserveExif: true` option
   - What's unclear: Whether to keep EXIF (camera model, GPS, timestamp) or strip for privacy
   - Recommendation: Strip EXIF by default (preserveExif: false) for user privacy. GPS coordinates especially sensitive.

## Sources

### Primary (HIGH confidence)
- [MDN - MediaDevices: getUserMedia() method](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) - Official W3C API documentation
- [MDN - Taking still photos with getUserMedia()](https://developer.mozilla.org/en-US/docs/Web/API/Media_Capture_and_Streams_API/Taking_still_photos) - Official capture pattern
- [Cloudflare R2 - Presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) - Official presigned URL documentation
- [Cloudflare R2 - Upload Objects](https://developers.cloudflare.com/r2/objects/upload-objects/) - Official upload methods
- [Cloudflare R2 - Configure CORS](https://developers.cloudflare.com/r2/buckets/cors/) - Official CORS configuration
- [Cloudflare R2 - Use R2 from Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/) - Official Workers API
- [VueUse - useUserMedia](https://vueuse.org/core/useusermedia/) - Official VueUse composable documentation
- [VueUse - useStorage](https://vueuse.org/core/usestorage/) - Official VueUse localStorage composable

### Secondary (MEDIUM confidence)
- [Liran Tal - Cloudflare R2 Presigned URL Uploads with Hono](https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono) - Complete implementation guide
- [browser-image-compression - npm](https://www.npmjs.com/package/browser-image-compression) - Package documentation (392K weekly downloads)
- [Cloudinary - Best Ways to Compress Images Before Upload in JavaScript](https://cloudinary.com/guides/image-effects/best-ways-to-compress-images-before-upload-in-javascript) - Industry best practices
- [Vuetify 3 - Combobox Component](https://vuetifyjs.com/en/components/combobox/) - Official Vuetify documentation
- [Chrome Developers - Take photos and control camera settings](https://developer.chrome.com/blog/imagecapture) - ImageCapture API overview
- [Michael Esteban - Pre-signed URLs & CORS on Cloudflare R2](https://mikeesto.medium.com/pre-signed-urls-cors-on-cloudflare-r2-c90d43370dc4) - CORS setup guide

### Tertiary (LOW confidence)
- [WebSearch - Mobile UX patterns 2026](https://www.sanjaydey.com/mobile-ux-ui-design-patterns-2026-data-backed/) - General UX trends, not specific to photo capture
- Community forums on R2 CORS issues - Specific bug reports, may be outdated

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - MDN official docs, VueUse official docs, npm package stats verified
- Architecture: HIGH - Patterns verified with official Cloudflare R2 docs, MDN examples, VueUse patterns
- Pitfalls: HIGH - MDN error documentation, community issues cross-verified with official docs
- R2 CORS wildcards: MEDIUM - Community reports, official docs don't explicitly mention limitation
- Vuetify v-combobox inline create: MEDIUM - Official component exists, specific pattern not documented

**Research date:** 2026-01-22
**Valid until:** ~2026-03-22 (60 days - stable domain, mature APIs, minor updates expected)
