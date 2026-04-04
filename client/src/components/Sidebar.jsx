import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function Sidebar({ open, onToggle }) {
  const { spaces, fetchSpaces, currentSpace, pages, fetchPages, createPage, deletePage, user, setCurrentSpace, currentSpaceId, search, searchResults, clearSearch } = useStore()
  const { spaceId } = useParams()
  const navigate = useNavigate()
  const [expandedPages, setExpandedPages] = useState({})
  const [showNewPage, setShowNewPage] = useState(false)
  const [newPageTitle, setNewPageTitle] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearchResults, setShowSearchResults] = useState(false)

  const handleSearch = async (q) => {
    setSearchQuery(q)
    if (!q.trim()) {
      clearSearch()
      setShowSearchResults(false)
      return
    }
    await search(q)
    setShowSearchResults(true)
  }

  useEffect(() => {
    fetchSpaces()
  }, [])

  useEffect(() => {
    if (spaceId) {
      fetchPages(spaceId)
    }
  }, [spaceId])

  const handleSwitchSpace = async (id) => {
    await setCurrentSpace(id)
    navigate(`/space/${id}`)
  }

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

          <span className="text-sm mr-2 cursor-pointer" onClick={() => navigate(`/page/${page.id}`)}>📄</span>
          <span className="text-sm flex-1 truncate cursor-pointer" onClick={() => navigate(`/page/${page.id}`)}>{page.title || 'Untitled'}</span>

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
        'w-64'
      } overflow-hidden flex-shrink-0`}
    >
      {/* Current Space Header */}
      <div className="px-3 pt-4 pb-2">
        <button
          onClick={() => navigate('/spaces')}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 hover:border-primary/40 transition-all duration-200 text-left group"
          title="点击切换工作空间"
        >
          <span className="text-xl">{currentSpace?.icon || currentSpace?.icon || '📁'}</span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-text-primary truncate">{currentSpace?.name || spaceId ? '加载中...' : '选择空间'}</p>
            <p className="text-xs text-secondary">点击切换</p>
          </div>
          <svg className="w-4 h-4 text-primary flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* Search */}
        <div className="px-3 mb-2">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={() => searchQuery && setShowSearchResults(true)}
              placeholder="Search pages..."
              className="w-full h-8 pl-8 pr-3 text-xs border border-border rounded-lg bg-gray-50 focus:bg-white focus:border-primary outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); clearSearch(); setShowSearchResults(false) }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-200 rounded"
              >
                <svg className="w-3 h-3 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {showSearchResults && searchResults.length > 0 && (
            <div className="mt-1 bg-white border border-border rounded-lg shadow-card overflow-hidden max-h-64 overflow-y-auto">
              {searchResults.map((r) => (
                <button
                  key={r.id}
                  onClick={() => { navigate(`/page/${r.id}`); setShowSearchResults(false); setSearchQuery('') }}
                  className="w-full text-left px-3 py-2 hover:bg-gray-50 transition-colors border-b border-border last:border-0"
                >
                  <p className="text-xs font-medium text-text-primary truncate">{r.title || 'Untitled'}</p>
                  <p className="text-xs text-secondary truncate mt-0.5">{r.space_name}</p>
                </button>
              ))}
            </div>
          )}
          {showSearchResults && searchQuery && searchResults.length === 0 && (
            <div className="mt-1 bg-white border border-border rounded-lg shadow-card px-3 py-2 text-xs text-secondary text-center">
              No results found
            </div>
          )}
        </div>

        {/* Spaces */}
        <div className="px-3 mb-2">
          <div className="flex items-center justify-between mb-2 px-2">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Spaces</span>
            <Link
              to="/spaces"
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              title="切换/管理空间"
            >
              <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            </Link>
          </div>

          <div className="space-y-0.5">
            {spaces.map((space) => (
              <button
                key={space.id}
                onClick={() => handleSwitchSpace(space.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
                  spaceId === space.id
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'hover:bg-gray-100 text-text-primary'
                }`}
              >
                <span className="text-base">{space.icon || '📁'}</span>
                <span className="flex-1 truncate text-left">{space.name}</span>
                <span className="text-xs text-secondary">{space.page_count || 0}</span>
              </button>
            ))}

            {spaces.length === 0 && (
              <p className="text-xs text-secondary px-3 py-2">No spaces yet</p>
            )}
          </div>
        </div>

        {(currentSpace || spaceId) && (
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
      {(currentSpace || spaceId) && (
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

      {/* Admin Links - only show for admins */}
      {user?.role === 'admin' && (
        <div className="border-t border-border p-3 flex items-center gap-2 flex-col">
          <div className="px-3 py-1 text-xs font-semibold text-secondary uppercase tracking-wider w-full">管理</div>
          <Link
            to="/admin/users"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-secondary hover:bg-gray-100 hover:text-text-primary transition-colors w-full"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            用户管理
          </Link>
          <Link
            to="/admin/invites"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-secondary hover:bg-gray-100 hover:text-text-primary transition-colors w-full"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
            </svg>
            邀请码
          </Link>
          <Link
            to="/admin/audit"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-secondary hover:bg-gray-100 hover:text-text-primary transition-colors w-full"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            审计日志
          </Link>
        </div>
      )}
    </aside>
  )
}
