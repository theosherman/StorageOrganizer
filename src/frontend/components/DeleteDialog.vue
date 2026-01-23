<script setup lang="ts">
import { ref } from 'vue'

interface DialogOptions {
  title: string
  message: string
  details?: string[]
}

const dialog = ref(false)
const options = ref<DialogOptions>({ title: '', message: '' })
let resolvePromise: ((value: boolean) => void) | null = null

function open(opts: DialogOptions): Promise<boolean> {
  options.value = opts
  dialog.value = true
  return new Promise((resolve) => {
    resolvePromise = resolve
  })
}

function handleCancel() {
  dialog.value = false
  if (resolvePromise) {
    resolvePromise(false)
    resolvePromise = null
  }
}

function handleConfirm() {
  dialog.value = false
  if (resolvePromise) {
    resolvePromise(true)
    resolvePromise = null
  }
}

defineExpose({ open })
</script>

<template lang="pug">
v-dialog(v-model="dialog" max-width="500" persistent)
  v-card
    v-card-title.d-flex.align-center.gap-2
      v-icon(color="warning") mdi-alert
      span {{ options.title }}
    v-card-text
      p {{ options.message }}
      v-list(v-if="options.details && options.details.length > 0" dense)
        v-list-item(v-for="detail in options.details" :key="detail")
          v-list-item-title • {{ detail }}
    v-card-actions
      v-spacer
      v-btn(variant="text" @click="handleCancel") Cancel
      v-btn(color="error" variant="flat" @click="handleConfirm") Delete
</template>
