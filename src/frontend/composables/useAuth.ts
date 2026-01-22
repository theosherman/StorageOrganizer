import { ref, computed } from 'vue'
import { api } from '../api/client'

interface User { email: string; name: string; pictureUrl?: string }

const user = ref<User | null>(null)
const loading = ref(true)
const initialized = ref(false)

export function useAuth() {
  const isAuthenticated = computed(() => !!user.value)

  async function fetchUser() {
    if (initialized.value) return
    loading.value = true
    try {
      const res = await api<{ user: User | null }>('/auth/me')
      user.value = res.user
    } catch { user.value = null }
    finally { loading.value = false; initialized.value = true }
  }

  function signIn() {
    const baseUrl = import.meta.env.DEV ? 'http://localhost:8787' : ''
    window.location.href = `${baseUrl}/auth/google`
  }

  async function signOut() {
    await api('/auth/signout', { method: 'POST' })
    user.value = null
    window.location.href = '/login'
  }

  return { user, loading, isAuthenticated, fetchUser, signIn, signOut }
}
