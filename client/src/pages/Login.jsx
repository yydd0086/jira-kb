import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showRequestInvite, setShowRequestInvite] = useState(false)
  const [requestEmail, setRequestEmail] = useState('')
  const [requestSent, setRequestSent] = useState(false)
  const [requestLoading, setRequestLoading] = useState(false)
  const { login } = useStore()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      // After login, check if user has a current_space_id
      // If not, redirect to space selector
      const spaceId = localStorage.getItem('currentSpaceId')
      if (spaceId) {
        navigate(`/space/${spaceId}`)
      } else {
        navigate('/spaces')
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const handleRequestInvite = async (e) => {
    e.preventDefault()
    if (!requestEmail.trim()) return
    setRequestLoading(true)
    try {
      setRequestSent(true)
    } finally {
      setRequestLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md slide-up">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-primary to-primary-dark rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-white text-lg font-bold">KB</span>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-text-primary font-display">KB Pang</h1>
          <p className="text-secondary mt-1 text-sm">Sign in to your workspace</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-card p-8">
          <h2 className="text-xl font-semibold text-text-primary mb-6 font-display">Welcome back</h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-error text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">用户名 / 邮箱</label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input"
                placeholder="you@company.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="input"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full h-11 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <div className="mt-5 text-center">
            {!showRequestInvite ? (
              <p className="text-sm text-secondary">
                Don't have an account?{' '}
                <button
                  onClick={() => setShowRequestInvite(true)}
                  className="text-primary font-medium hover:underline"
                >
                  Request an invite
                </button>
              </p>
            ) : requestSent ? (
              <div className="p-3 bg-green-50 border border-green-100 rounded-lg text-green-700 text-sm">
                <p className="font-medium">请求已发送！</p>
                <p className="text-xs mt-1">请联系管理员获取邀请码，然后前往 /invite/CODE 注册。</p>
                <button
                  onClick={() => { setShowRequestInvite(false); setRequestSent(false); }}
                  className="mt-2 text-xs underline"
                >
                  返回登录
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestInvite} className="space-y-2">
                <p className="text-sm text-secondary mb-2">输入邮箱，管理员将发送邀请码给你</p>
                <input
                  type="email"
                  value={requestEmail}
                  onChange={(e) => setRequestEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="input w-full text-sm"
                  required
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRequestInvite(false)}
                    className="flex-1 py-2 border rounded-lg text-sm hover:bg-gray-50"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={requestLoading}
                    className="flex-1 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-dark disabled:opacity-50"
                  >
                    {requestLoading ? '发送中...' : '请求邀请'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-5 p-4 bg-gray-50 rounded-xl">
            <p className="text-xs font-medium text-secondary mb-2">Demo account:</p>
            <p className="text-xs text-text-primary">admin@KBPang.com</p>
            <p className="text-xs text-text-primary">admin123</p>
          </div>
        </div>
      </div>
    </div>
  )
}
