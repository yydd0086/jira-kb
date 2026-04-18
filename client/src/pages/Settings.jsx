import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function Settings() {
  const { spaceId } = useParams()
  const navigate = useNavigate()
  const { currentSpace, fetchSpace, user } = useStore()
  const [members, setMembers] = useState({ owner: null, members: [] })
  const [allUsers, setAllUsers] = useState([])
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('editor')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('members')
  const [webhooks, setWebhooks] = useState([])
  const [newWebhook, setNewWebhook] = useState({ provider: 'feishu', webhook_url: '', secret: '', events: ['comment', 'mention'] })
  const [addingWebhook, setAddingWebhook] = useState(false)
  const [webhookError, setWebhookError] = useState('')
  const [testingWebhook, setTestingWebhook] = useState(null)
  const [toasts, setToasts] = useState([])

  const addToast = (message, type = 'info') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }

  const loadMembers = async () => {
    try {
      const res = await fetch(`/api/spaces/${spaceId}/members`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      const data = await res.json()
      setMembers(data)
    } catch (err) {
      console.error(err)
    }
  }

  const loadAllUsers = async () => {
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      const data = await res.json()
      setAllUsers(data)
    } catch (err) {
      console.error(err)
    }
  }

  const loadWebhooks = async () => {
    try {
      const res = await fetch(`/api/spaces/${spaceId}/webhooks`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      const data = await res.json()
      setWebhooks(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (spaceId) {
      fetchSpace(spaceId)
      loadMembers()
      loadAllUsers()
      loadWebhooks()
    }
  }, [spaceId])

  const handleAddWebhook = async (e) => {
    e.preventDefault()
    if (!newWebhook.webhook_url.trim()) return
    setAddingWebhook(true)
    setWebhookError('')
    try {
      const res = await fetch(`/api/spaces/${spaceId}/webhooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(newWebhook)
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to add webhook')
      }
      setNewWebhook({ provider: 'feishu', webhook_url: '', secret: '', events: ['comment', 'mention'] })
      loadWebhooks()
    } catch (err) {
      setWebhookError(err.message)
    } finally {
      setAddingWebhook(false)
    }
  }

  const handleToggleWebhook = async (wh) => {
    try {
      await fetch(`/api/webhooks/${wh.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ enabled: !wh.enabled })
      })
      loadWebhooks()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteWebhook = async (whId) => {
    if (!confirm('Remove this webhook?')) return
    try {
      await fetch(`/api/webhooks/${whId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      loadWebhooks()
    } catch (err) {
      console.error(err)
    }
  }

  const handleTestWebhook = async (wh) => {
    setTestingWebhook(wh.id)
    try {
      const res = await fetch(`/api/webhooks/${wh.id}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      const data = await res.json()
      if (data.success) {
        addToast('✅ 测试消息已发送！请检查你的' + (wh.provider === 'feishu' ? '飞书' : '钉钉') + '群。', 'success')
      } else {
        addToast('❌ 发送失败: ' + (data.error || '未知错误'), 'error')
      }
    } catch (err) {
      addToast('❌ 发送失败', 'error')
    } finally {
      setTestingWebhook(null)
    }
  }

  const handleInvite = async (e) => {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/spaces/${spaceId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to invite')
      setInviteEmail('')
      loadMembers()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveMember = async (userId) => {
    if (!confirm('Remove this member from the space?')) return
    try {
      await fetch(`/api/spaces/${spaceId}/members/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })
      loadMembers()
    } catch (err) {
      console.error(err)
    }
  }

  const handleChangeRole = async (userId, newRole) => {
    try {
      await fetch(`/api/spaces/${spaceId}/members/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ role: newRole })
      })
      loadMembers()
    } catch (err) {
      console.error(err)
    }
  }

  if (!currentSpace) {
    return <div className="p-8 text-center text-secondary">Loading...</div>
  }

  const isOwner = currentSpace.owner_id === user?.id || currentSpace.owner_name === user?.username
  const isAdmin = isOwner || members.members?.some(m => m.user_id === user?.id && m.role === 'admin')

  return (
    <div className="p-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <button onClick={() => navigate(`/space/${spaceId}`)} className="text-sm text-secondary hover:text-primary mb-3 flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to space
        </button>
        <div className="flex items-center gap-3">
          <span className="text-4xl">{currentSpace.icon}</span>
          <div>
            <h1 className="text-2xl font-bold text-text-primary font-display">{currentSpace.name}</h1>
            <p className="text-sm text-secondary">Space Settings</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab('members')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
            activeTab === 'members' ? 'bg-white text-text-primary shadow-sm' : 'text-secondary hover:text-text-primary'
          }`}
        >
          Members
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
            activeTab === 'settings' ? 'bg-white text-text-primary shadow-sm' : 'text-secondary hover:text-text-primary'
          }`}
        >
          General
        </button>
        <button
          onClick={() => setActiveTab('webhooks')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
            activeTab === 'webhooks' ? 'bg-white text-text-primary shadow-sm' : 'text-secondary hover:text-text-primary'
          }`}
        >
          🔗 Webhooks
        </button>
      </div>

      {/* Members Tab */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          {isAdmin && (
            <div className="bg-white rounded-xl border border-border p-5">
              <h3 className="font-semibold text-text-primary mb-4">Invite Members</h3>
              <form onSubmit={handleInvite} className="flex gap-3">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Enter user email address"
                  className="input flex-1"
                  list="all-users"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="input w-32"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="submit" disabled={loading} className="btn-primary">
                  {loading ? 'Adding...' : 'Invite'}
                </button>
              </form>
              <datalist id="all-users">
                {allUsers.map(u => (
                  <option key={u.id} value={u.email}>{u.username}</option>
                ))}
              </datalist>
              {error && <p className="text-error text-sm mt-2">{error}</p>}
            </div>
          )}

          {/* Owner */}
          <div className="bg-white rounded-xl border border-border p-5">
            <h3 className="font-semibold text-text-primary mb-3">Owner</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary-dark text-white flex items-center justify-center font-semibold">
                  {members.owner?.username?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-text-primary">{members.owner?.username}</p>
                  <p className="text-sm text-secondary">{members.owner?.email}</p>
                </div>
              </div>
              <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs font-medium rounded-full">Owner</span>
            </div>
          </div>

          {/* Members */}
          {members.members?.length > 0 && (
            <div className="bg-white rounded-xl border border-border p-5">
              <h3 className="font-semibold text-text-primary mb-3">Members ({members.members.length})</h3>
              <div className="space-y-3">
                {members.members.map(member => (
                  <div key={member.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center font-semibold">
                        {member.username?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-text-primary">{member.username}</p>
                        <p className="text-sm text-secondary">{member.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin ? (
                        <>
                          <select
                            value={member.role}
                            onChange={(e) => handleChangeRole(member.user_id, e.target.value)}
                            className="text-sm border border-border rounded-lg px-2 py-1"
                          >
                            <option value="viewer">Viewer</option>
                            <option value="editor">Editor</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            onClick={() => handleRemoveMember(member.user_id)}
                            className="p-2 hover:bg-red-50 text-error rounded-lg transition-colors"
                            title="Remove member"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </>
                      ) : (
                        <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                          member.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                          member.role === 'editor' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {member.role}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {members.members?.length === 0 && (
            <div className="bg-white rounded-xl border border-border p-8 text-center">
              <p className="text-secondary text-sm">No additional members yet</p>
            </div>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-xl border border-border p-5">
          <h3 className="font-semibold text-text-primary mb-4">Role Permissions</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
              <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs font-medium rounded-full">Owner</span>
              <span className="text-sm text-text-secondary">Full control: manage space, invite members, delete space</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
              <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">Admin</span>
              <span className="text-sm text-text-secondary">Manage members, edit all pages, create/delete pages</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
              <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">Editor</span>
              <span className="text-sm text-text-secondary">Create pages, edit pages they created</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <span className="px-3 py-1 bg-gray-200 text-gray-600 text-xs font-medium rounded-full">Viewer</span>
              <span className="text-sm text-text-secondary">View all pages, cannot edit or create</span>
            </div>
          </div>
        </div>
      )}

      {/* Webhooks Tab */}
      {activeTab === 'webhooks' && isOwner && (
        <div className="space-y-5">
          {/* Add new webhook */}
          <div className="bg-white rounded-xl border border-border p-5">
            <h3 className="font-semibold text-text-primary mb-1">添加 Webhook</h3>
            <p className="text-sm text-secondary mb-4">配置后，页面更新将自动推送到飞书或钉钉群</p>

            <form onSubmit={handleAddWebhook} className="space-y-3">
              <div className="flex gap-3">
                <select
                  value={newWebhook.provider}
                  onChange={(e) => setNewWebhook({ ...newWebhook, provider: e.target.value })}
                  className="input w-36"
                >
                  <option value="feishu">飞书机器人</option>
                  <option value="dingtalk">钉钉机器人</option>
                </select>
                <input
                  type="url"
                  value={newWebhook.webhook_url}
                  onChange={(e) => setNewWebhook({ ...newWebhook, webhook_url: e.target.value })}
                  placeholder={newWebhook.provider === 'feishu' ? '飞书 Webhook URL' : '钉钉 Webhook URL'}
                  className="input flex-1"
                  required
                />
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={newWebhook.secret}
                  onChange={(e) => setNewWebhook({ ...newWebhook, secret: e.target.value })}
                  placeholder={newWebhook.provider === 'feishu' ? '签名密钥（可选）' : '密钥（可选）'}
                  className="input flex-1"
                />
                <button type="submit" disabled={addingWebhook} className="btn-primary">
                  {addingWebhook ? '添加中...' : '添加 Webhook'}
                </button>
              </div>
              {webhookError && <p className="text-error text-sm">{webhookError}</p>}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-secondary">触发事件：</span>
                {['comment', 'mention', 'page_update'].map(ev => (
                  <label key={ev} className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={newWebhook.events.includes(ev)}
                      onChange={(e) => {
                        const events = e.target.checked
                          ? [...newWebhook.events, ev]
                          : newWebhook.events.filter(x => x !== ev)
                        setNewWebhook({ ...newWebhook, events })
                      }}
                      className="rounded border-border"
                    />
                    {ev === 'comment' ? '💬 评论' : ev === 'mention' ? '@ 提及' : '📝 页面更新'}
                  </label>
                ))}
              </div>
            </form>
          </div>

          {/* Existing webhooks */}
          {webhooks.length > 0 && (
            <div className="bg-white rounded-xl border border-border p-5">
              <h3 className="font-semibold text-text-primary mb-4">已配置的 Webhooks</h3>
              <div className="space-y-3">
                {webhooks.map(wh => (
                  <div key={wh.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/80 to-primary flex items-center justify-center text-white text-sm flex-shrink-0">
                      {wh.provider === 'feishu' ? '飞' : '钉'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-text-primary">
                          {wh.provider === 'feishu' ? '飞书机器人' : '钉钉机器人'}
                        </p>
                        <span className={`px-2 py-0.5 text-xs rounded-full ${wh.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {wh.enabled ? '已启用' : '已禁用'}
                        </span>
                      </div>
                      <p className="text-xs text-secondary truncate mt-0.5">{wh.webhook_url}</p>
                      <p className="text-xs text-secondary mt-0.5">
                        触发: {JSON.parse(wh.events || '[]').join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleToggleWebhook(wh)}
                        className={`p-1.5 rounded-lg transition-colors ${wh.enabled ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-100'}`}
                        title={wh.enabled ? '禁用' : '启用'}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d={wh.enabled ? "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" : "M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"} />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleTestWebhook(wh)}
                        disabled={testingWebhook === wh.id}
                        className="p-1.5 rounded-lg text-secondary hover:bg-blue-50 hover:text-blue-600 transition-colors"
                        title="发送测试消息"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDeleteWebhook(wh.id)}
                        className="p-1.5 rounded-lg text-secondary hover:bg-red-50 hover:text-error transition-colors"
                        title="删除"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {webhooks.length === 0 && (
            <div className="bg-white rounded-xl border border-border p-8 text-center">
              <div className="text-4xl mb-3">🔗</div>
              <p className="text-text-primary font-medium mb-1">暂无 Webhook</p>
              <p className="text-sm text-secondary">添加飞书或钉钉机器人，将更新推送到你的群</p>
            </div>
          )}

          {/* Setup instructions */}
          <div className="bg-blue-50 rounded-xl border border-blue-100 p-5">
            <h4 className="text-sm font-semibold text-blue-900 mb-2">📋 配置说明</h4>
            <div className="space-y-2 text-sm text-blue-800">
              <div>
                <p className="font-medium">飞书机器人配置：</p>
                <p className="text-blue-700 text-xs mt-0.5">1. 在群设置中添加"自定义机器人"</p>
                <p className="text-blue-700 text-xs">2. 复制 Webhook URL（含 sign 参数）</p>
                <p className="text-blue-700 text-xs">3. 开启"签名校验"并复制密钥填入上方</p>
              </div>
              <div>
                <p className="font-medium">钉钉机器人配置：</p>
                <p className="text-blue-700 text-xs mt-0.5">1. 在群设置中添加"自定义机器人"</p>
                <p className="text-blue-700 text-xs">2. 选择"加签"模式并复制密钥</p>
                <p className="text-blue-700 text-xs">3. 填入 Webhook URL 和密钥</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl shadow-lg text-sm text-white fade-in ${
                t.type === 'error' ? 'bg-red-500' : t.type === 'success' ? 'bg-green-600' : 'bg-gray-800'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
