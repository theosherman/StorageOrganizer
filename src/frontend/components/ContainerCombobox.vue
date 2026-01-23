<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { mdiPackageVariant } from '@mdi/js'
import { useContainers } from '../composables/useContainers'

interface Props {
  modelValue: string | null
  locationId?: string
  label?: string
}

const props = withDefaults(defineProps<Props>(), {
  label: 'Container'
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
}>()

const { containers, loading, error, fetchContainers, createContainer } = useContainers()

const selectedContainer = ref<any>(null)
const search = ref<string | null>(null)
const creating = ref(false)
const recentlyCreatedIds = ref<Set<string>>(new Set())

// Computed items for combobox (container objects)
const items = computed(() => containers.value)

// Map container ID to container object for v-model binding
watch(() => props.modelValue, (newId) => {
  if (newId) {
    selectedContainer.value = containers.value.find(c => c.id === newId) || null
  } else {
    selectedContainer.value = null
  }
}, { immediate: true })

watch(selectedContainer, (newContainer) => {
  emit('update:modelValue', newContainer?.id || null)
})

onMounted(async () => {
  if (props.locationId) {
    await fetchContainers(props.locationId)
  }
})

// Handle combobox update (either selection or new input)
async function handleUpdate(value: any) {
  // If value is a string, it's a new container name
  if (typeof value === 'string') {
    await handleCreateContainer(value)
  } else if (value && typeof value === 'object') {
    // It's an existing container object
    selectedContainer.value = value
  } else {
    // Null or cleared
    selectedContainer.value = null
  }
}

async function handleCreateContainer(name: string) {
  if (!props.locationId) {
    error.value = 'Cannot create container: no location selected'
    return
  }

  if (!name || name.trim().length === 0) {
    return
  }

  creating.value = true
  try {
    const newContainer = await createContainer({
      locationId: props.locationId,
      name: name.trim()
    })

    // Track as recently created
    recentlyCreatedIds.value.add(newContainer.id)

    // Select the newly created container
    selectedContainer.value = newContainer
    search.value = null
  } catch (e: any) {
    console.error('Failed to create container:', e)
  } finally {
    creating.value = false
  }
}

function isNew(containerId: string): boolean {
  return recentlyCreatedIds.value.has(containerId)
}
</script>

<template lang="pug">
v-combobox(
  :model-value="selectedContainer"
  @update:model-value="handleUpdate"
  :items="items"
  item-title="name"
  item-value="id"
  :label="label"
  :loading="loading || creating"
  :error-messages="error || undefined"
  clearable
  return-object
)
  template(v-slot:item="{ props: itemProps, item }")
    v-list-item(v-bind="itemProps")
      template(v-slot:prepend)
        v-avatar(:color="item.raw.colorLabel || 'grey'" size="32")
          v-icon(:icon="mdiPackageVariant" size="20")
      template(v-slot:append v-if="isNew(item.raw.id)")
        v-chip(color="success" size="small" variant="flat") New
</template>
