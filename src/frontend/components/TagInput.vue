<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  modelValue: string[]
  suggestions?: string[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:modelValue': [value: string[]]
}>()

const tags = computed({
  get: () => props.modelValue,
  set: (value: string[]) => emit('update:modelValue', value)
})
</script>

<template lang="pug">
v-combobox(
  v-model="tags"
  :items="suggestions || []"
  label="Tags"
  multiple
  chips
  closable-chips
  hint="Press enter to add tags"
  persistent-hint
)
</template>
