import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useStore } from '../store'
import StatsPanel from '../components/StatsPanel'

export default function Space() {
  const { spaceId } = useParams()
  const navigate = useNavigate()
  const { currentSpace, fetchSpace, pages, fetchPages, createPage, deletePage } = useStore()
  const [showNewPage, setShowNewPage] = useState(false)
  const [newPageTitle, setNewPageTitle] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (spaceId) {
      fetchSpace(spaceId)
      fetchPages(spaceId)
    }
  }, [spaceId])

  const handleCreatePage = async (e) => {
    e.preventDefault()
    if (!newPageTitle.trim()) return
    setLoading(true)
    try {
      const page = await createPage(spaceId, newPageTitle.trim())
      navigate(`/page/${page.id}`)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
      setShowNewPage(false)
      setNewPageTitle('')
    }
  }

  const rootPages = pages.filter((p) => !p.parent_id)
  const getChildPages = (parentId) => pages.filter((p) => p.parent_id === parentId)

  if (!currentSpace) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-secondary">Loading...</div>
      </div>
    )
  }

  return (
    <div className="flex gap-6 p-8 max-w-7xl mx-auto">
      {/* Main Content - Pages List */}
      <div className="flex-1 min-w-0">
        {/* Space Header */}
        <div className="mb-8 flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl flex items-center justify-center text-3xl">
              {currentSpace.icon}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-text-primary font-display">{currentSpace.name}</h1>
              {currentSpace.description && (
                <p className="text-secondary text-sm mt-1">{currentSpace.description}</p>
              )}
              <p className="text-xs text-secondary mt-1">
                Created by {currentSpace.owner_name} · {pages.length} pages
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => navigate(`/space/${spaceId}/settings`)}
              className="btn-secondary flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Settings
            </button>
            <button
              onClick={() => setShowNewPage(true)}
              className="btn-primary flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New page
            </button>
          </div>
        </div>

        {/* Quick Create */}
        {showNewPage && (
          <div className="mb-6 p-4 bg-white rounded-xl border border-border fade-in">
            <form onSubmit={handleCreatePage} className="flex gap-3">
              <input
                autoFocus
                type="text"
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                placeholder="Enter page title..."
                className="input flex-1"
              />
              <button
                type="submit"
                disabled={loading || !newPageTitle.trim()}
                className="btn-primary"
              >
                {loading ? 'Creating...' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => { setShowNewPage(false); setNewPageTitle('') }}
                className="btn-secondary"
              >
                Cancel
              </button>
            </form>
          </div>
        )}

        {/* Pages List */}
        {rootPages.length > 0 ? (
          <div className="space-y-2">
            {rootPages.map((page) => (
              <PageItem
                key={page.id}
                page={page}
                childPages={getChildPages(page.id)}
                getChildPages={getChildPages}
                onDelete={(id) => {
                  if (confirm('Delete this page?')) deletePage(id)
                }}
                depth={0}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border border-border">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-5">
              <span className="text-4xl">📄</span>
            </div>
            <h2 className="text-lg font-semibold text-text-primary mb-2 font-display">No pages yet</h2>
            <p className="text-secondary text-sm mb-5">Create your first page to start documenting</p>
            <button onClick={() => setShowNewPage(true)} className="btn-primary">
              Create first page
            </button>
          </div>
        )}
      </div>

      {/* Stats Panel Sidebar */}
      <div className="w-72 flex-shrink-0">
        <StatsPanel spaceId={spaceId} />
      </div>
    </div>
  )
}

function PageItem({ page, childPages, getChildPages, onDelete, depth }) {
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(depth < 1)

  return (
    <div>
      <div className="bg-white border border-border rounded-xl p-4 hover:shadow-card transition-all group">
        <div className="flex items-center gap-3">
          {childPages.length > 0 ? (
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <svg
                className={`w-4 h-4 text-secondary transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : (
            <span className="w-8" />
          )}

          <span className="text-lg">📄</span>

          <div className="flex-1 min-w-0">
            <Link
              to={`/page/${page.id}`}
              className="font-medium text-text-primary hover:text-primary transition-colors"
            >
              {page.title || 'Untitled'}
            </Link>
            <p className="text-xs text-secondary mt-0.5">
              {page.author_name} · {page.updated_at ? new Date(page.updated_at).toLocaleDateString() : 'Not updated'}
            </p>
          </div>

          <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-opacity">
            <button
              onClick={() => navigate(`/page/${page.id}`)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Edit"
            >
              <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={() => onDelete(page.id)}
              className="p-2 hover:bg-red-50 hover:text-error rounded-lg transition-colors"
              title="Delete"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {expanded && childPages.length > 0 && (
        <div className="ml-8 mt-2 space-y-2 slide-in">
          {childPages.map((child) => (
            <PageItem
              key={child.id}
              page={child}
              childPages={getChildPages(child.id)}
              getChildPages={getChildPages}
              onDelete={onDelete}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}
