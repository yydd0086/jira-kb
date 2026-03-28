import { create } from 'zustand'
import axios from 'axios'
import { API_URL } from './config'

const api = axios.create({ baseURL: API_URL })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export const useStore = create((set, get) => ({
  token: localStorage.getItem('token') || null,
  user: null,
  spaces: [],
  currentSpace: null,
  pages: [],
  currentPage: null,
  searchResults: [],

  // Auth
  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('token', data.token)
    set({ token: data.token, user: data.user })
  },

  register: async (username, email, password) => {
    const { data } = await api.post('/auth/register', { username, email, password })
    localStorage.setItem('token', data.token)
    set({ token: data.token, user: data.user })
  },

  logout: () => {
    localStorage.removeItem('token')
    set({ token: null, user: null, spaces: [], currentSpace: null, pages: [], currentPage: null })
    window.location.href = '/login'
  },

  checkAuth: async () => {
    const token = localStorage.getItem('token')
    if (!token) return
    try {
      const { data } = await api.get('/auth/me')
      set({ user: data, token })
    } catch {
      localStorage.removeItem('token')
      set({ token: null })
    }
  },

  // Spaces
  fetchSpaces: async () => {
    const { data } = await api.get('/spaces')
    set({ spaces: data })
  },

  createSpace: async (name, description, icon) => {
    const { data } = await api.post('/spaces', { name, description, icon })
    set((state) => ({ spaces: [data, ...state.spaces] }))
    return data
  },

  fetchSpace: async (id) => {
    const { data } = await api.get(`/spaces/${id}`)
    set({ currentSpace: data })
    return data
  },

  updateSpace: async (id, updates) => {
    const { data } = await api.put(`/spaces/${id}`, updates)
    set((state) => ({
      currentSpace: data,
      spaces: state.spaces.map((s) => (s.id === id ? data : s))
    }))
  },

  deleteSpace: async (id) => {
    await api.delete(`/spaces/${id}`)
    set((state) => ({
      spaces: state.spaces.filter((s) => s.id !== id),
      currentSpace: state.currentSpace?.id === id ? null : state.currentSpace
    }))
  },

  // Pages
  fetchPages: async (spaceId) => {
    const { data } = await api.get(`/spaces/${spaceId}/pages`)
    set({ pages: data })
    return data
  },

  createPage: async (spaceId, title, parentId) => {
    const { data } = await api.post(`/spaces/${spaceId}/pages`, { title, parent_id: parentId })
    set((state) => ({ pages: [...state.pages, data] }))
    return data
  },

  fetchPage: async (id) => {
    const { data } = await api.get(`/pages/${id}`)
    set({ currentPage: data })
    return data
  },

  updatePage: async (id, updates) => {
    const { data } = await api.put(`/pages/${id}`, updates)
    set((state) => ({
      currentPage: data,
      pages: state.pages.map((p) => (p.id === id ? data : p))
    }))
    return data
  },

  deletePage: async (id) => {
    await api.delete(`/pages/${id}`)
    set((state) => ({
      pages: state.pages.filter((p) => p.id !== id),
      currentPage: state.currentPage?.id === id ? null : state.currentPage
    }))
  },

  // Versions
  fetchVersions: async (pageId) => {
    const { data } = await api.get(`/pages/${pageId}/versions`)
    return data
  },

  restoreVersion: async (pageId, versionId) => {
    await api.post(`/pages/${pageId}/versions/${versionId}/restore`)
    const { data } = await api.get(`/pages/${pageId}`)
    set({ currentPage: data })
    return data
  },

  // Search
  search: async (q) => {
    if (!q.trim()) {
      set({ searchResults: [] })
      return
    }
    const { data } = await api.get(`/search`, { params: { q } })
    set({ searchResults: data })
  },

  clearSearch: () => set({ searchResults: [] }),
}))
