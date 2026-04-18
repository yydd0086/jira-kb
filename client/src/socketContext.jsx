import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { useStore } from './store'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const socketRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [collaborators, setCollaborators] = useState({}) // pageId -> { [userId]: { username, color } }
  const [cursors, setCursors] = useState({}) // pageId -> { [userId]: { cursor, color, username } }
  const { token } = useStore()

  useEffect(() => {
    if (!token) return

    const socket = io(window.location.origin, {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling']
    })

    socketRef.current = socket

    socket.on('connect', () => {
      setConnected(true)
    })

    socket.on('disconnect', () => {
      setConnected(false)
    })

    // Presence updates
    socket.on('presence:update', ({ pageId, viewers }) => {
      setCollaborators(prev => ({
        ...prev,
        [pageId]: viewers.reduce((acc, v) => {
          acc[v.userId] = { username: v.username, color: v.color }
          return acc
        }, {})
      }))
    })

    // Cursor updates
    socket.on('cursor:update', ({ userId, username, color, cursor }) => {
      setCursors(prev => {
        const next = { ...prev }
        for (const [pageId, pageCursors] of Object.entries(next)) {
          if (pageCursors[userId] !== undefined) {
            next[pageId] = { ...pageCursors, [userId]: { cursor, color, username } }
            return next
          }
        }
        return prev
      })
    })

    // Remote page updates
    socket.on('page:remote_update', ({ content, updatedBy }) => {
      // Emit custom event for PageEditor to handle
      window.dispatchEvent(new CustomEvent('collab:update', {
        detail: { content, updatedBy }
      }))
    })

    socket.on('page:remote_title', ({ title, updatedBy }) => {
      window.dispatchEvent(new CustomEvent('collab:title', {
        detail: { title, updatedBy }
      }))
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [token])

  // Join a page room
  const joinPage = (pageId) => {
    socketRef.current?.emit('page:join', { pageId })
  }

  // Leave a page room
  const leavePage = (pageId) => {
    socketRef.current?.emit('page:leave', { pageId })
    setCollaborators(prev => {
      const next = { ...prev }
      delete next[pageId]
      return next
    })
    setCursors(prev => {
      const next = { ...prev }
      delete next[pageId]
      return next
    })
  }

  // Emit cursor move
  const moveCursor = (pageId, cursor) => {
    socketRef.current?.emit('cursor:move', { pageId, cursor })
  }

  // Emit page update
  const updatePage = (pageId, content, version) => {
    socketRef.current?.emit('page:update', { pageId, content, version })
  }

  // Emit title update
  const updateTitle = (pageId, title) => {
    socketRef.current?.emit('page:title', { pageId, title })
  }

  return (
    <SocketContext.Provider value={{
      connected,
      collaborators,
      cursors,
      joinPage,
      leavePage,
      moveCursor,
      updatePage,
      updateTitle,
      socket: socketRef.current
    }}>
      {children}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  return useContext(SocketContext)
}
