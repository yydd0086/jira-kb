import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useStore } from './store'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Space from './pages/Space'
import PageEditor from './pages/PageEditor'
import Settings from './pages/Settings'
import Layout from './components/Layout'

function App() {
  const { token, checkAuth } = useStore()

  useEffect(() => {
    checkAuth()
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/invite/:token" element={<InvitePage />} />
          <Route path="/login" element={token ? <Navigate to="/" /> : <Login />} />
        <Route path="/register" element={token ? <Navigate to="/" /> : <Register />} />
        <Route path="/" element={token ? <Layout /> : <Navigate to="/login" />}>
          <Route index element={<Dashboard />} />
          <Route path="space/:spaceId" element={<Space />} />
          <Route path="space/:spaceId/settings" element={<Settings />} />
          <Route path="page/:pageId" element={<PageEditor />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
