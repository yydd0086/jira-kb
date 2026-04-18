import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function NotificationBell() {
  const { fetchNotifications, fetchUnreadCount, markNotificationRead, markAllNotificationsRead, notifications, unreadCount } = useStore()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef(null)
  const navigate = useNavigate()
  const firstClickRef = useRef(false)

  useEffect(() => {
    fetchUnreadCount()
    const interval = setInterval(() => fetchUnreadCount(), 30000)
    return () => clearInterval(interval)
  }, [])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('click', handleClick, { capture: true })
    return () => document.removeEventListener('click', handleClick, { capture: true })
  }, [open])

  const handleToggle = async (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (open) {
      setOpen(false)
      return
    }
    setLoading(true)
    setOpen(true)
    await fetchNotifications()
    setLoading(false)
  }

  const handleNotifClick = async (notif) => {
    if (!notif.is_read) {
      await markNotificationRead(notif.id)
    }
    if (notif.link) {
      navigate(notif.link)
    }
    setOpen(false)
  }

  const NOTIF_ICONS = {
    comment: '💬',
    mention: '@',
    page_update: '📝',
    space_invite: '📧',
    system: '🔔'
  }

  const formatTime = (createdAt) => {
    const date = new Date(createdAt)
    const now = new Date()
    const diffMs = now - date
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    if (diffMins < 1) return '刚刚'
    if (diffMins < 60) return `${diffMins}分钟前`
    if (diffHours < 24) return `${diffHours}小时前`
    if (diffDays < 7) return `${diffDays}天前`
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onMouseDown={handleToggle}
        className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
        title="通知"
      >
        <svg className="w-5 h-5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-error text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-white rounded-2xl shadow-card-hover border border-border overflow-hidden z-[9999] fade-in"
          onMouseDown={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-gray-50/50">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-text-primary">通知</h3>
              {unreadCount > 0 && (
                <span className="text-xs text-error font-medium">{unreadCount} 未读</span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onMouseDown={(e) => { e.stopPropagation(); markAllNotificationsRead() }}
                className="text-xs text-primary hover:underline px-2 py-1 rounded hover:bg-primary/5 transition-colors"
              >
                全部已读
              </button>
            )}
          </div>

          {/* Notification list */}
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12 text-secondary text-sm">
                <svg className="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                加载中...
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-secondary text-sm gap-2">
                <span className="text-3xl">🔔</span>
                <p>暂无通知</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <button
                  key={notif.id}
                  onMouseDown={(e) => { e.stopPropagation(); handleNotifClick(notif) }}
                  className={`w-full text-left px-4 py-3 border-b border-border/50 last:border-0 hover:bg-gray-50/50 transition-colors ${
                    !notif.is_read ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-lg flex-shrink-0 mt-0.5">
                      {NOTIF_ICONS[notif.type] || '🔔'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug ${!notif.is_read ? 'font-medium text-text-primary' : 'text-text-secondary'}`}>
                        {notif.title}
                      </p>
                      {notif.body && (
                        <p className="text-xs text-secondary mt-0.5 truncate">{notif.body}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">{formatTime(notif.created_at)}</p>
                    </div>
                    {!notif.is_read && (
                      <span className="w-2 h-2 bg-primary rounded-full flex-shrink-0 mt-2" />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
