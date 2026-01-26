<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { mdiArrowLeft, mdiPlus, mdiPencil, mdiDelete, mdiPackageVariant, mdiMagnify } from '@mdi/js'
import { useLocations } from '../composables/useLocations'
import { useContainers } from '../composables/useContainers'
import EntityForm from '../components/EntityForm.vue'
import DeleteDialog from '../components/DeleteDialog.vue'

const route = useRoute()
const router = useRouter()
const { locations } = useLocations()
const { containers, loading, fetchContainers, createContainer, updateContainer, deleteContainer, getContainerStats } = useContainers()

const entityForm = ref<InstanceType<typeof EntityForm>>()
const deleteDialog = ref<InstanceType<typeof DeleteDialog>>()

const locationId = computed(() => route.params.id as string)
const location = computed(() => locations.value.find(l => l.id === locationId.value))

onMounted(() => fetchContainers(locationId.value))

function openCreateDialog() {
  entityForm.value?.open()
}

function openEditDialog(container: any) {
  entityForm.value?.open({
    name: container.name,
    description: container.description,
    colorLabel: container.colorLabel
  }, container.id)
}

async function handleSave({ data, id }: { data: any; id?: string }) {
  try {
    if (id) await updateContainer(id, data)
    else await createContainer({ ...data, locationId: locationId.value })
    entityForm.value?.close()
  } catch (e: any) {
    console.error('Save failed:', e)
  }
}

async function handleDelete(container: any) {
  try {
    const count = await getContainerStats(container.id)
    const details = count > 0 ? [`${count} item${count === 1 ? '' : 's'} will be deleted`] : undefined
    const confirmed = await deleteDialog.value?.open({
      title: 'Delete Container?',
      message: `Delete "${container.name}"? This cannot be undone.`,
      details
    })
    if (confirmed) await deleteContainer(container.id)
  } catch (e: any) {
    console.error('Delete failed:', e)
  }
}

function navigateToContainer(id: string) {
  router.push(`/containers/${id}`)
}

const colors = ['red', 'pink', 'purple', 'blue', 'cyan', 'teal', 'green', 'lime', 'yellow', 'orange', 'brown', 'grey']
</script>

<template lang="pug">
v-app-bar(color="primary")
  v-btn(:icon="mdiArrowLeft" @click="router.back()")
  v-app-bar-title {{ location?.name || 'Location' }}
  v-spacer
  v-btn(:icon="mdiMagnify" variant="text" @click="router.push('/search')")

v-main
  v-container
    v-progress-linear(v-if="loading" indeterminate)
    div(v-else-if="containers.length === 0")
      v-card.text-center.pa-8
        v-icon(:icon="mdiPackageVariant" size="64" color="grey-lighten-1")
        h2.text-h6.mt-4.mb-2 No Containers Yet
        p.text-body-2.text-medium-emphasis Add containers to organize items in this location
    v-list(v-else)
      v-list-item(v-for="c in containers" :key="c.id" @click="navigateToContainer(c.id)")
        template(#prepend)
          v-avatar(:color="c.colorLabel || 'grey'")
            v-icon {{ mdiPackageVariant }}
        v-list-item-title {{ c.name }}
        v-list-item-subtitle(v-if="c.description") {{ c.description }}
        template(#append)
          v-btn(:icon="mdiPencil" size="small" variant="text" @click.stop="openEditDialog(c)")
          v-btn(:icon="mdiDelete" size="small" variant="text" color="error" @click.stop="handleDelete(c)")

v-fab(:icon="mdiPlus" color="primary" app appear location="bottom end" @click="openCreateDialog")

EntityForm(ref="entityForm" entity-name="Container" @save="handleSave")
  template(#default="{ form, errors }")
    v-text-field(v-model="form.name" label="Name" :error-messages="errors.name" autofocus)
    v-textarea(v-model="form.description" label="Description (optional)" rows="3" :error-messages="errors.description")
    v-select(v-model="form.colorLabel" label="Color Label (optional)" :items="colors" clearable)

DeleteDialog(ref="deleteDialog")
</template>
