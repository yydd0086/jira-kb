/**
 * Socket.IO Server - Real-time collaboration
 * Attaches to existing Express server
 */
import { Server as HttpServer } from 'http'
import { Server as SocketIOServer, Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'

const JWT_SECRET = process.env.JWT_SECRET || 'kb-pang-secret-change-in-production'

// Presence state: who is currently viewing/editing which page
const presence = new Map<string, Map<string, { userId: string; username: string; color: string; socketId: string; cursor?: CursorPosition; lastSeen: number }>>()
// pageId -> Map<socketId, Presence>

interface CursorPosition {
  anchor: number
  head: number
  userId: string
  username: string
  color: string
}

const CURSOR_COLORS = [
  '#E94F37', '#3DDC84', '#7B61FF', '#FF9F1C',
  '#00B4D8', '#EF476F', '#06D6A0', '#118AB2'
]

function getColor(index: number) {
  return CURSOR_COLORS[index % CURSOR_COLORS.length]
}

export function setupSocketIO(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    },
    path: '/socket.io'
  })

  // Auth middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    if (!token) {
      // Allow anonymous read-only presence
      socket.data.user = null
      return next()
    }
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any
      socket.data.user = {
        id: decoded.id,
        username: decoded.username,
        email: decoded.email
      }
      next()
    } catch {
      socket.data.user = null
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user

    // Join a page room for collaboration
    socket.on('page:join', ({ pageId }) => {
      socket.join(`page:${pageId}`)

      if (user) {
        // Track presence
        if (!presence.has(pageId)) {
          presence.set(pageId, new Map())
        }
        const colorIndex = presence.get(pageId)!.size
        presence.get(pageId)!.set(socket.id, {
          userId: user.id,
          username: user.username,
          color: getColor(colorIndex),
          socketId: socket.id,
          lastSeen: Date.now()
        })

        // Broadcast updated presence to everyone in the room
        const viewers = getPresence(pageId)
        io.to(`page:${pageId}`).emit('presence:update', { pageId, viewers })

        // Notify others that user joined
        socket.to(`page:${pageId}`).emit('collab:join', {
          userId: user.id,
          username: user.username,
          color: getColor(colorIndex)
        })
      }
    })

    // Leave page room
    socket.on('page:leave', ({ pageId }) => {
      socket.leave(`page:${pageId}`)
      if (user && presence.has(pageId)) {
        presence.get(pageId)!.delete(socket.id)
        const viewers = getPresence(pageId)
        io.to(`page:${pageId}`).emit('presence:update', { pageId, viewers })

        socket.to(`page:${pageId}`).emit('collab:leave', {
          userId: user.id,
          username: user.username
        })
      }
    })

    // Cursor position update (throttled on client side)
    socket.on('cursor:move', ({ pageId, cursor }) => {
      if (!user || !presence.has(pageId)) return
      const viewer = presence.get(pageId)!.get(socket.id)
      if (viewer) {
        viewer.cursor = cursor
        viewer.lastSeen = Date.now()
      }
      // Broadcast cursor to others in the room (not self)
      socket.to(`page:${pageId}`).emit('cursor:update', {
        userId: user.id,
        username: user.username,
        color: presence.get(pageId)?.get(socket.id)?.color,
        cursor
      })
    })

    // Page content update (broadcast to all other clients)
    socket.on('page:update', ({ pageId, content, version }) => {
      if (!user) return
      socket.to(`page:${pageId}`).emit('page:remote_update', {
        content,
        version,
        updatedBy: {
          userId: user.id,
          username: user.username
        }
      })
    })

    // Page title update
    socket.on('page:title', ({ pageId, title }) => {
      if (!user) return
      socket.to(`page:${pageId}`).emit('page:remote_title', {
        title,
        updatedBy: { userId: user.id, username: user.username }
      })
    })

    // Disconnect cleanup
    socket.on('disconnect', () => {
      // Clean up from all pages
      presence.forEach((viewers, pageId) => {
        if (viewers.has(socket.id)) {
          viewers.delete(socket.id)
          const viewers_list = getPresence(pageId)
          io.to(`page:${pageId}`).emit('presence:update', { pageId, viewers: viewers_list })
          io.to(`page:${pageId}`).emit('collab:leave', {
            userId: viewers.get(socket.id)?.userId,
            username: viewers.get(socket.id)?.username
          })
        }
      })
    })
  })

  return io
}

function getPresence(pageId: string) {
  if (!presence.has(pageId)) return []
  return Array.from(presence.get(pageId)!.values()).map(v => ({
    userId: v.userId,
    username: v.username,
    color: v.color,
    cursor: v.cursor,
    lastSeen: v.lastSeen
  }))
}

export { presence }
