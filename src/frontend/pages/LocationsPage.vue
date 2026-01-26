<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { mdiAccount, mdiPlus, mdiPencil, mdiDelete, mdiMapMarker, mdiMagnify } from '@mdi/js'
import { useAuth } from '../composables/useAuth'
import { useLocations } from '../composables/useLocations'
import EntityForm from '../components/EntityForm.vue'
import DeleteDialog from '../components/DeleteDialog.vue'

const router = useRouter()
const { user, signOut } = useAuth()
const { locations, loading, fetchLocations, createLocation, updateLocation, deleteLocation, getLocationStats } = useLocations()

const entityForm = ref<InstanceType<typeof EntityForm>>()
const deleteDialog = ref<InstanceType<typeof DeleteDialog>>()

onMounted(() => fetchLocations())

function openCreateDialog() {
  entityForm.value?.open()
}

function openEditDialog(location: any) {
  entityForm.value?.open({ name: location.name, description: location.description }, location.id)
}

async function handleSave({ data, id }: { data: any; id?: string }) {
  try {
    if (id) await updateLocation(id, data)
    else await createLocation(data)
    entityForm.value?.close()
  } catch (e: any) {
    console.error('Save failed:', e)
  }
}

async function handleDelete(location: any) {
  try {
    const count = await getLocationStats(location.id)
    const details = count > 0 ? [`${count} container${count === 1 ? '' : 's'} will be deleted`] : undefined
    const confirmed = await deleteDialog.value?.open({
      title: 'Delete Location?',
      message: `Delete "${location.name}"? This cannot be undone.`,
      details
    })
    if (confirmed) await deleteLocation(location.id)
  } catch (e: any) {
    console.error('Delete failed:', e)
  }
}

function navigateToDetail(id: string) {
  router.push(`/locations/${id}`)
}
</script>

<template lang="pug">
v-app-bar(color="primary")
  v-app-bar-title Locations
  v-spacer
  v-btn(:icon="mdiMagnify" variant="text" @click="router.push('/search')")
  v-menu(v-if="user")
    template(#activator="{ props }")
      v-btn(v-bind="props" icon)
        v-avatar(size="32")
          v-img(v-if="user.pictureUrl" :src="user.pictureUrl")
          v-icon(v-else) {{ mdiAccount }}
    v-list
      v-list-item
        v-list-item-title {{ user.name || user.email }}
        v-list-item-subtitle {{ user.email }}
      v-divider
      v-list-item(@click="signOut")
        v-list-item-title Sign Out

v-main
  v-container
    v-progress-linear(v-if="loading" indeterminate)
    div(v-else-if="locations.length === 0")
      v-card.text-center.pa-8
        v-icon(:icon="mdiMapMarker" size="64" color="grey-lighten-1")
        h2.text-h6.mt-4.mb-2 No Locations Yet
        p.text-body-2.text-medium-emphasis Start organizing by creating your first location
    v-list(v-else)
      v-list-item(v-for="loc in locations" :key="loc.id" @click="navigateToDetail(loc.id)")
        template(#prepend)
          v-avatar(color="primary")
            v-icon {{ mdiMapMarker }}
        v-list-item-title {{ loc.name }}
        v-list-item-subtitle(v-if="loc.description") {{ loc.description }}
        template(#append)
          v-btn(:icon="mdiPencil" size="small" variant="text" @click.stop="openEditDialog(loc)")
          v-btn(:icon="mdiDelete" size="small" variant="text" color="error" @click.stop="handleDelete(loc)")

v-fab(:icon="mdiPlus" color="primary" app appear location="bottom end" @click="openCreateDialog")

EntityForm(ref="entityForm" entity-name="Location" @save="handleSave")
  template(#default="{ form, errors }")
    v-text-field(v-model="form.name" label="Name" :error-messages="errors.name" autofocus)
    v-textarea(v-model="form.description" label="Description (optional)" rows="3" :error-messages="errors.description")

DeleteDialog(ref="deleteDialog")
</template>
