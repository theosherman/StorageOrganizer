import { useStorage } from '@vueuse/core'

export function useLastUsedContainer() {
  // VueUse useStorage provides reactive localStorage with SSR-safe defaults
  const lastUsedContainerId = useStorage<string | null>('lastUsedContainerId', null)

  function setLastUsedContainer(containerId: string) {
    lastUsedContainerId.value = containerId
  }

  function clearLastUsedContainer() {
    lastUsedContainerId.value = null
  }

  return {
    lastUsedContainerId,
    setLastUsedContainer,
    clearLastUsedContainer
  }
}
