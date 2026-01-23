<script setup lang="ts">
import { ref, computed } from 'vue'

interface Props {
  entityName: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  save: [data: any]
}>()

const dialog = ref(false)
const form = ref<any>({})
const errors = ref<Record<string, string>>({})
const editId = ref<string | null>(null)

const title = computed(() => {
  return editId.value ? `Edit ${props.entityName}` : `Create ${props.entityName}`
})

function open(data?: any, id?: string) {
  form.value = data ? { ...data } : {}
  editId.value = id || null
  errors.value = {}
  dialog.value = true
}

function close() {
  dialog.value = false
  form.value = {}
  editId.value = null
  errors.value = {}
}

function submit() {
  emit('save', { data: form.value, id: editId.value })
}

defineExpose({ open, close })
</script>

<template lang="pug">
v-dialog(v-model="dialog" max-width="600" persistent)
  v-card
    v-card-title {{ title }}
    v-card-text
      slot(:form="form" :errors="errors")
    v-card-actions
      v-spacer
      v-btn(variant="text" @click="close") Cancel
      v-btn(color="primary" variant="flat" @click="submit") Save
</template>
