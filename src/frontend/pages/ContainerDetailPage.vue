<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { mdiArrowLeft, mdiPlus, mdiMagnify } from '@mdi/js'
import { useContainers } from '../composables/useContainers'
import { useItems } from '../composables/useItems'
import ItemCard from '../components/ItemCard.vue'
import TagInput from '../components/TagInput.vue'
import EntityForm from '../components/EntityForm.vue'
import DeleteDialog from '../components/DeleteDialog.vue'

const route = useRoute()
const router = useRouter()
const containerId = route.params.id as string

const { getContainer } = useContainers()
const { items, fetchItems, createItem, updateItem, deleteItem } = useItems()
const formDialog = ref<InstanceType<typeof EntityForm>>()
const deleteDialog = ref<InstanceType<typeof DeleteDialog>>()
const container = ref<{ id: string; name: string; colorLabel?: string } | null>(null)
const loadingContainer = ref(true)

const containerColor = computed(() => container.value?.colorLabel || 'grey')

onMounted(async () => {
  try {
    container.value = await getContainer(containerId)
  } finally {
    loadingContainer.value = false
  }
  await fetchItems(containerId)
})

function openCreate() {
  formDialog.value?.open({ containerId, title: '', description: '', tags: [] })
}

function openEdit(item: { id: string; title: string; description?: string; tags: string[] }) {
  formDialog.value?.open({ title: item.title, description: item.description, tags: [...item.tags] }, item.id)
}

async function handleSave({ data, id }: { data: any; id?: string }) {
  if (id) {
    await updateItem(id, { title: data.title, description: data.description, tags: data.tags })
  } else {
    await createItem({ containerId, title: data.title, description: data.description, tags: data.tags })
  }
  formDialog.value?.close()
}

async function handleDelete(item: { id: string; title: string }) {
  const ok = await deleteDialog.value?.open({
    title: 'Delete Item',
    message: `Delete "${item.title}"?`
  })
  if (ok) await deleteItem(item.id)
}
</script>

<template lang="pug">
v-app-bar(:color="containerColor")
  v-btn(icon @click="router.back()")
    v-icon {{ mdiArrowLeft }}
  v-app-bar-title
    span(v-if="loadingContainer") Loading...
    span(v-else) {{ container?.name || 'Container' }}
    v-chip(v-if="container?.colorLabel" size="small" :color="container.colorLabel" class="ml-2") {{ container.colorLabel }}
  v-spacer
  v-btn(:icon="mdiMagnify" variant="text" @click="router.push('/search')")

v-main
  v-container
    v-progress-circular(v-if="loadingContainer" indeterminate)

    v-row(v-else-if="!items.length" justify="center")
      v-col(cols="12" sm="8" class="text-center py-12")
        p.text-h6.mt-4 No items yet
        p.text-body-2.text-medium-emphasis Add items to this container
        v-btn(color="primary" class="mt-4" @click="openCreate") Add Item

    div(v-else)
      ItemCard(
        v-for="item in items"
        :key="item.id"
        :title="item.title"
        :description="item.description"
        :tags="item.tags"
        @edit="openEdit(item)"
        @delete="handleDelete(item)"
      )

    v-btn(v-if="items.length" fab color="primary" position="fixed" location="bottom end" class="mb-4 mr-4" @click="openCreate")
      v-icon {{ mdiPlus }}

  EntityForm(ref="formDialog" entity-name="Item" @save="handleSave")
    template(#default="{ form }")
      v-text-field(v-model="form.title" label="Title" :rules="[v => !!v || 'Required']")
      v-textarea(v-model="form.description" label="Description" rows="3")
      TagInput(v-model="form.tags")

  DeleteDialog(ref="deleteDialog")
</template>
