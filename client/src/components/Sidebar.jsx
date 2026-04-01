import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function Sidebar({ open, onToggle }) {
  const { spaces, fetchSpaces, currentSpace, pages, fetchPages, createPage, deletePage } = useStore()
  const { spaceId } = useParams()
  const navigate = useNavigate()
  const [expandedPages, setExpandedPages] = useState({})
  const [showNewPage, setShowNewPage] = useState(false)
  const [newPageTitle, setNewPageTitle] = useState('')

  useEffect(() => {
    fetchSpaces()
  }, [])

  useEffect(() => {
    if (spaceId) {
      fetchPages(spaceId)
    }
  }, [spaceId])

  const togglePage = (pageId) => {
    setExpandedPages((prev) => ({ ...prev, [pageId]: !prev[pageId] }))
  }

  const buildTree = () => {
    const map = {}
    const roots = []
    pages.forEach((p) => {
      map[p.id] = { ...p, children: [] }
    })
    pages.forEach((p) => {
      if (p.parent_id && map[p.parent_id]) {
        map[p.parent_id].children.push(map[p.id])
      } else {
        roots.push(map[p.id])
      }
    })
    return roots
  }

  const renderPage = (page, depth = 0) => {
    const isExpanded = expandedPages[page.id]
    const hasChildren = page.children && page.children.length > 0
    const isActive = window.location.pathname === `/page/${page.id}`

    return (
      <div key={page.id}>
        <div
          className={`group flex items-center h-9 rounded-lg cursor-pointer transition-all duration-200 ${
            isActive
              ? 'bg-primary/10 text-primary font-medium'
              : 'hover:bg-gray-100 text-text-primary'
          }`}
          style={{ paddingLeft: `${12 + depth * 16}px` }}
        >
          {hasChildren ? (
            <button
              onClick={() => togglePage(page.id)}
              className="w-5 h-5 flex items-center justify-center hover:bg-gray-200 rounded transition-colors"
            >
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : (
            <span className="w-5" />
          )}

          <span className="text-sm mr-2">📄</span>
          <span className="text-sm flex-1 truncate">{page.title || 'Untitled'}</span>

          <div className="opacity-0 group-hover:opacity-100 flex gap-0.5 mr-1 transition-opacity">
            <button
              onClick={() => { setShowNewPage(true); setNewPageTitle('') }}
              className="p-1.5 hover:bg-gray-200 rounded transition-colors"
              title="Add child page"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={() => {
                if (confirm('Delete this page?')) deletePage(page.id)
              }}
              className="p-1.5 hover:bg-red-100 hover:text-error rounded transition-colors"
              title="Delete"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        {isExpanded && hasChildren && (
          <div className="slide-in">
            {page.children.map((child) => renderPage(child, depth + 1))}
          </div>
        )}

        {showNewPage && (
          <div style={{ paddingLeft: `${12 + (depth + 1) * 16}px` }} className="mt-1 pr-2">
            <input
              autoFocus
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Enter') {
                  if (newPageTitle.trim()) {
                    const page = await createPage(spaceId, newPageTitle.trim(), page.id)
                    navigate(`/page/${page.id}`)
                    setShowNewPage(false)
                  }
                } else if (e.key === 'Escape') {
                  setShowNewPage(false)
                }
              }}
              onBlur={() => setShowNewPage(false)}
              placeholder="Page title..."
              className="w-full h-8 px-3 text-sm border border-primary rounded-lg outline-none"
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <aside
      className={`bg-white border-r border-border flex flex-col transition-all duration-300 ${
        open ? 'w-64' : 'w-0'
      } overflow-hidden flex-shrink-0`}
    >
      <div className="flex-1 overflow-y-auto py-4">
        {/* Spaces */}
        <div className="px-3 mb-3">
          <div className="flex items-center justify-between mb-2 px-2">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Spaces</span>
            <Link
              to="/"
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              title="New space"
            >
              <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </Link>
          </div>

          <div className="space-y-0.5">
            {spaces.map((space) => (
              <Link
                key={space.id}
                to={`/space/${space.id}`}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
                  spaceId === space.id
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'hover:bg-gray-100 text-text-primary'
                }`}
              >
                <span className="text-base">{space.icon || '📁'}</span>
                <span className="flex-1 truncate">{space.name}</span>
                <span className="text-xs text-secondary">{space.page_count || 0}</span>
              </Link>
            ))}

            {spaces.length === 0 && (
              <p className="text-xs text-secondary px-3 py-2">No spaces yet</p>
            )}
          </div>
        </div>

        {spaceId && currentSpace && (
          <>
            <div className="border-t border-border mx-3 my-2" />
            <div className="px-3">
              <div className="flex items-center justify-between mb-2 px-2">
                <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Pages</span>
                <button
                  onClick={() => {
                    setShowNewPage(true)
                    setNewPageTitle('')
                  }}
                  className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                  title="New page"
                >
                  <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>

              <div className="space-y-0.5">
                {buildTree().map((page) => renderPage(page))}

                {pages.length === 0 && (
                  <p className="text-xs text-secondary px-2 py-2">No pages yet</p>
                )}
              </div>

              {showNewPage && !pages.some((p) => p.parent_id) && (
                <div className="mt-1 pr-2">
                  <input
                    autoFocus
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter') {
                        if (newPageTitle.trim()) {
                          const page = await createPage(spaceId, newPageTitle.trim())
                          navigate(`/page/${page.id}`)
                          setShowNewPage(false)
                        }
                      } else if (e.key === 'Escape') {
                        setShowNewPage(false)
                      }
                    }}
                    onBlur={() => setShowNewPage(false)}
                    placeholder="Page title..."
                    className="w-full h-8 px-3 text-sm border border-primary rounded-lg outline-none"
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bottom Actions */}
      {spaceId && currentSpace && (
        <div className="border-t border-border p-3 flex items-center gap-2">
          <Link
            to={`/space/${spaceId}/settings`}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-secondary hover:bg-gray-100 hover:text-text-primary transition-colors flex-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Space Settings
          </Link>
        </div>
      )}
    </aside>
  )
}
