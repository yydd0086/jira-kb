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

  useEffect(() => {
    if (spaceId) {
      fetchSpace(spaceId)
      loadMembers()
      loadAllUsers()
    }
  }, [spaceId])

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
    </div>
  )
}
