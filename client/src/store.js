import { create } from 'zustand'
import axios from 'axios'
import { API_URL } from './config'

const api = axios.create({ baseURL: API_URL })

// Persist currentSpaceId
const getCurrentSpaceId = () => localStorage.getItem('currentSpaceId')
const setCurrentSpaceId = (id) => {
  if (id) localStorage.setItem('currentSpaceId', id)
  else localStorage.removeItem('currentSpaceId')
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // Always send current space context
  const spaceId = getCurrentSpaceId()
  if (spaceId) {
    config.headers['X-Space-Id'] = spaceId
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('currentSpaceId')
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
  currentSpaceId: getCurrentSpaceId(),
  pages: [],
  currentPage: null,
  searchResults: [],

  // Auth
  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('token', data.token)
    
    // Set current space from user's last selection
    const spaceId = data.user?.current_space_id || null
    setCurrentSpaceId(spaceId)
    set({ token: data.token, user: data.user, currentSpaceId: spaceId })
    
    // If user has a current space, pre-fetch it
    if (spaceId) {
      try {
        const spaceData = await api.get(`/spaces/${spaceId}`)
        set({ currentSpace: spaceData.data })
      } catch (e) {
        // Space may not exist anymore, clear it
        setCurrentSpaceId(null)
        set({ currentSpaceId: null, currentSpace: null })
      }
    }
  },

  register: async (username, email, password) => {
    const { data } = await api.post('/auth/register', { username, email, password })
    localStorage.setItem('token', data.token)
    set({ token: data.token, user: data.user })
  },

  logout: () => {
    localStorage.removeItem('token')
    localStorage.removeItem('currentSpaceId')
    set({ token: null, user: null, spaces: [], currentSpace: null, currentSpaceId: null, pages: [], currentPage: null })
    window.location.href = '/login'
  },

  checkAuth: async () => {
    const token = localStorage.getItem('token')
    if (!token) return
    try {
      const { data } = await api.get('/auth/me')
      const spaceId = data.current_space_id || getCurrentSpaceId()
      setCurrentSpaceId(spaceId)
      set({ user: data, token, currentSpaceId: spaceId })
      
      // If user has a space set, pre-fetch it
      if (spaceId) {
        try {
          const spaceData = await api.get(`/spaces/${spaceId}`)
          set({ currentSpace: spaceData.data })
        } catch (e) {
          setCurrentSpaceId(null)
          set({ currentSpaceId: null, currentSpace: null })
        }
      }
    } catch {
      localStorage.removeItem('token')
      localStorage.removeItem('currentSpaceId')
      set({ token: null, currentSpaceId: null })
    }
  },

  // Switch current space (multi-tenancy)
  setCurrentSpace: async (spaceId) => {
    // Optimistic update
    setCurrentSpaceId(spaceId)
    set({ currentSpaceId: spaceId, pages: [], currentPage: null })
    
    // Persist to server
    await api.patch('/users/current-space', { spaceId })
    
    // Refetch space details
    try {
      const { data } = await api.get(`/spaces/${spaceId}`)
      set({ currentSpace: data })
    } catch (e) {
      set({ currentSpace: null })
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
    // Auto-select the new space as current
    await get().setCurrentSpace(data.id)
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
      currentSpace: state.currentSpace?.id === id ? null : state.currentSpace,
      currentSpaceId: state.currentSpace?.id === id ? null : state.currentSpaceId
    }))
    // Clear local storage if we deleted current space
    if (get().currentSpaceId === id) {
      setCurrentSpaceId(null)
      set({ currentSpaceId: null })
    }
  },

  // Pages
  fetchPages: async (spaceId) => {
    const { data } = await api.get(`/spaces/${spaceId}/pages`)
    set({ pages: data })
    return data
  },

  createPage: async (spaceId, title, parentId, templateId) => {
    const payload = { title, parent_id: parentId }
    if (templateId) payload.template_id = templateId
    const { data } = await api.post(`/spaces/${spaceId}/pages`, payload)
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

  // Audit logs
  fetchAuditLogs: async (pageId) => {
    const params = pageId ? { page_id: pageId } : {};
    const { data } = await api.get(`/audit_logs`, { params })
    return data
  },

  // Export
  exportPage: async (pageId, format) => {
    const response = await api.get(`/pages/${pageId}/export`, {
      params: { format },
      responseType: format === 'pdf' ? 'blob' : 'text',
    })
    return response.data
  },

  // ============ Templates ============
  fetchTemplates: async (spaceId) => {
    const params = spaceId ? { space_id: spaceId } : {}
    const { data } = await api.get('/templates', { params })
    return data
  },

  createTemplate: async (templateData) => {
    const { data } = await api.post('/templates', templateData)
    return data
  },

  // ============ Comments ============
  fetchComments: async (pageId) => {
    const { data } = await api.get(`/pages/${pageId}/comments`)
    return data
  },

  createComment: async (pageId, content, parentId, mentions) => {
    const { data } = await api.post(`/pages/${pageId}/comments`, { content, parent_id: parentId, mentions })
    return data
  },

  updateComment: async (commentId, content, mentions) => {
    const { data } = await api.put(`/comments/${commentId}`, { content, mentions })
    return data
  },

  deleteComment: async (commentId) => {
    await api.delete(`/comments/${commentId}`)
    return true
  },

  fetchCommentCount: async (pageId) => {
    const { data } = await api.get(`/pages/${pageId}/comments/count`)
    return data.count
  },

  // ============ Notifications ============
  notifications: [],
  unreadCount: 0,

  fetchNotifications: async (page = 1) => {
    const { data } = await api.get('/notifications', { params: { page } })
    set({ notifications: data.notifications, unreadCount: data.unread })
    return data
  },

  fetchUnreadCount: async () => {
    const { data } = await api.get('/notifications/count')
    set({ unreadCount: data.unread })
    return data.unread
  },

  markNotificationRead: async (id) => {
    await api.put(`/notifications/${id}/read`)
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, is_read: 1 } : n
      ),
      unreadCount: Math.max(0, state.unreadCount - 1)
    }))
  },

  markAllNotificationsRead: async () => {
    await api.put('/notifications/read-all')
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, is_read: 1 })),
      unreadCount: 0
    }))
  },

  // ============ Analytics ============
  recordPageView: async (pageId, durationSeconds) => {
    try {
      await api.post(`/pages/${pageId}/views`, { duration_seconds: durationSeconds })
    } catch (e) {
      // Silently fail for analytics
    }
  },

  fetchPageStats: async (pageId) => {
    const { data } = await api.get(`/pages/${pageId}/stats`)
    return data
  },

  fetchPageViewers: async (pageId) => {
    const { data } = await api.get(`/pages/${pageId}/viewers`)
    return data
  },

  fetchSpaceStats: async (spaceId) => {
    const { data } = await api.get(`/spaces/${spaceId}/stats`)
    return data
  },
}))
