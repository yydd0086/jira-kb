import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useStore } from './store'
import { SocketProvider } from './socketContext'
import ErrorBoundary from './components/ErrorBoundary'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Space from './pages/Space'
import PageEditor from './pages/PageEditor'
import Settings from './pages/Settings'
import InvitePage from './pages/InvitePage'
import Layout from './components/Layout'
import AdminUsers from './pages/AdminUsers'
import AdminInvites from './pages/AdminInvites'
import AuditLog from './pages/AuditLog'
import SpaceSelector from './pages/SpaceSelector'

function App() {
  const { token, checkAuth, currentSpaceId } = useStore()

  useEffect(() => {
    checkAuth()
  }, [])

  return (
    <ErrorBoundary>
      <SocketProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/invite/:token" element={<InvitePage />} />
            <Route path="/login" element={token ? <Navigate to="/" /> : <Login />} />
            <Route path="/register" element={token ? <Navigate to="/" /> : <Register />} />

            {/* Space selector for multi-tenancy */}
            <Route path="/spaces" element={token ? <SpaceSelector /> : <Navigate to="/login" />} />

            <Route path="/" element={token ? <Layout /> : <Navigate to="/login" />}>
              {/* Redirect root to space selector if no current space */}
              <Route index element={<Navigate to={currentSpaceId ? `/space/${currentSpaceId}` : '/spaces'} />} />
              <Route path="space/:spaceId" element={<Space />} />
              <Route path="space/:spaceId/settings" element={<Settings />} />
              <Route path="page/:pageId" element={<PageEditor />} />
              <Route path="admin/users" element={<AdminUsers />} />
              <Route path="admin/invites" element={<AdminInvites />} />
              <Route path="admin/audit" element={<AuditLog />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </SocketProvider>
    </ErrorBoundary>
  )
}

export default App
