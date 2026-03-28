import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'

const EMOJI_OPTIONS = ['📁', '📚', '💼', '🚀', '🎯', '💡', '🔧', '📝', '🎨', '🏢', '🌐', '🔬', '⚡', '🎪', '📊', '🗂️']

export default function Dashboard() {
  const { spaces, fetchSpaces, createSpace, deleteSpace } = useStore()
  const [showCreate, setShowCreate] = useState(false)
  const [newSpace, setNewSpace] = useState({ name: '', description: '', icon: '📁' })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchSpaces()
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newSpace.name.trim()) return
    setLoading(true)
    try {
      await createSpace(newSpace.name.trim(), newSpace.description.trim(), newSpace.icon)
      setShowCreate(false)
      setNewSpace({ name: '', description: '', icon: '📁' })
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary font-display mb-1">Your Spaces</h1>
        <p className="text-secondary text-sm">Organize and manage your team knowledge</p>
      </div>

      {/* Spaces Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
        {/* Create new space card */}
        <button
          onClick={() => setShowCreate(true)}
          className="h-44 border-2 border-dashed border-border rounded-2xl hover:border-primary hover:bg-primary/5 transition-all flex flex-col items-center justify-center gap-3 text-secondary hover:text-primary"
        >
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <span className="font-medium text-sm">Create new space</span>
        </button>

        {/* Space cards */}
        {spaces.map((space, index) => (
          <div
            key={space.id}
            className="card p-6 group hover:border-primary/20 border border-transparent"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{space.icon}</span>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-text-primary truncate">
                    <Link to={`/space/${space.id}`} className="hover:text-primary transition-colors">
                      {space.name}
                    </Link>
                  </h3>
                  <p className="text-xs text-secondary mt-0.5">
                    {space.page_count || 0} pages · {space.owner_name}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  if (confirm(`Delete "${space.name}"? This cannot be undone.`)) {
                    deleteSpace(space.id)
                  }
                }}
                className="p-2 opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-error rounded-lg transition-all"
                title="Delete space"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>

            {space.description && (
              <p className="text-sm text-secondary line-clamp-2 mb-4">{space.description}</p>
            )}

            <Link
              to={`/space/${space.id}`}
              className="inline-flex items-center gap-1.5 text-sm text-primary font-medium hover:underline"
            >
              Open space
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        ))}
      </div>

      {spaces.length === 0 && !showCreate && (
        <div className="text-center py-20 bg-white rounded-2xl border border-border">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <span className="text-4xl">📚</span>
          </div>
          <h2 className="text-xl font-semibold text-text-primary mb-2 font-display">No spaces yet</h2>
          <p className="text-secondary text-sm mb-5 max-w-md mx-auto">
            Create your first knowledge space to start organizing your team's documents
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="btn-primary"
          >
            Create first space
          </button>
        </div>
      )}

      {/* Create Space Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <div className="fixed inset-0 bg-black/40" />
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-semibold text-text-primary mb-5 font-display">Create new space</h2>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">Space name</label>
                <input
                  autoFocus
                  type="text"
                  value={newSpace.name}
                  onChange={(e) => setNewSpace({ ...newSpace, name: e.target.value })}
                  required
                  className="input"
                  placeholder="e.g., Product Docs"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">Description (optional)</label>
                <textarea
                  value={newSpace.description}
                  onChange={(e) => setNewSpace({ ...newSpace, description: e.target.value })}
                  rows={2}
                  className="input h-auto py-2 resize-none"
                  placeholder="What is this space for?"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">Icon</label>
                <div className="flex flex-wrap gap-2">
                  {EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setNewSpace({ ...newSpace, icon: emoji })}
                      className={`w-10 h-10 text-lg rounded-lg border-2 transition-all ${
                        newSpace.icon === emoji
                          ? 'border-primary bg-primary/10'
                          : 'border-transparent hover:border-gray-200'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !newSpace.name.trim()}
                  className="btn-primary flex-1"
                >
                  {loading ? 'Creating...' : 'Create space'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
