import { ofetch } from 'ofetch'

export const api = ofetch.create({
  baseURL: import.meta.env.DEV ? 'http://localhost:8787' : '',
  credentials: 'include',
  onResponseError({ response }) {
    if (response.status === 401) window.location.href = '/login'
  }
})
