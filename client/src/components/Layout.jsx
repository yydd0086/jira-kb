import { useState, useRef, useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useStore } from '../store'
import Sidebar from './Sidebar'
import SearchModal from './SearchModal'
import NotificationBell from './NotificationBell'

export default function Layout() {
  const { user, logout } = useStore()
  const [sidebarOpen] = useState(true)
  const [searchOpen, setSearchOpen] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const navigate = useNavigate()
  const userMenuRef = useRef(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const handleClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar open={sidebarOpen} onToggle={() => {}} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* TopBar - BeOne style */}
        <header className="h-16 bg-white border-b border-border flex items-center px-6 gap-4 flex-shrink-0 shadow-navbar">
          <button
            onClick={() => {}}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="Toggle sidebar"
          >
            <svg className="w-5 h-5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary-dark rounded-lg flex items-center justify-center">
              <span className="text-white text-sm font-bold">KB</span>
            </div>
            <span className="font-semibold text-text-primary tracking-tight">KB Pang</span>
          </div>

          <div className="flex-1 max-w-xl mx-4">
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full h-10 bg-gray-50 hover:bg-gray-100 border border-border rounded-lg px-4 flex items-center gap-2.5 text-secondary text-sm transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span className="flex-1 text-left">Search...</span>
              <span className="text-xs bg-white px-1.5 py-0.5 rounded border border-border font-medium">
                {navigator.platform.includes('Mac') ? '⌘K' : 'Ctrl K'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />

            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary-dark text-white flex items-center justify-center text-sm font-semibold shadow-sm"
            >
              {user?.username?.charAt(0).toUpperCase()}
            </button>

            {showUserMenu && (
              <div className="absolute right-4 top-14 mt-2 w-56 bg-white rounded-xl shadow-card-hover border border-border overflow-hidden z-50 fade-in">
                <div className="px-4 py-3 border-b border-border bg-gray-50">
                  <p className="font-semibold text-sm text-text-primary">{user?.username}</p>
                  <p className="text-xs text-secondary mt-0.5">{user?.email}</p>
                </div>
                <div className="py-1">
                  <button
                    onClick={() => { logout(); navigate('/login') }}
                    className="w-full text-left px-4 py-2.5 text-sm text-error hover:bg-red-50 transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-auto bg-background">
          <Outlet />
        </main>
      </div>

      <SearchModal open={searchOpen} onClose={() => { setSearchOpen(false) }} />
    </div>
  )
}
