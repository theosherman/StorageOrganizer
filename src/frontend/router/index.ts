import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const routes = [
  { path: '/login', name: 'login', component: () => import('../pages/LoginPage.vue'), meta: { public: true } },
  { path: '/', redirect: '/locations' },
  { path: '/locations', name: 'locations', component: () => import('../pages/LocationsPage.vue') },
  { path: '/locations/:id', name: 'location-detail', component: () => import('../pages/LocationDetailPage.vue') },
  { path: '/containers/:id', name: 'container-detail', component: () => import('../pages/ContainerDetailPage.vue') },
  { path: '/capture', name: 'capture', component: () => import('../pages/CapturePage.vue') },
  { path: '/search', name: 'search', component: () => import('../pages/SearchPage.vue') },
]

const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach(async (to) => {
  const { fetchUser, isAuthenticated } = useAuth()
  await fetchUser()
  if (!to.meta.public && !isAuthenticated.value) return { name: 'login' }
  if (to.name === 'login' && isAuthenticated.value) return { name: 'locations' }
})

export default router
