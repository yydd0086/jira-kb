import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { useStore } from '../store'
import { useSocket } from '../socketContext'
import CommentSection from '../components/CommentSection'
import PageStats from '../components/PageStats'

export default function PageEditor() {
  const { pageId } = useParams()
  const navigate = useNavigate()
  const { currentPage, fetchPage, fetchSpace, fetchPages, updatePage, deletePage, fetchVersions, restoreVersion, user } = useStore()
  const { joinPage, leavePage, moveCursor, updatePage: socketUpdate, collaborators, cursors } = useSocket() || {}
  const [title, setTitle] = useState('')
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [versions, setVersions] = useState([])
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [showActions, setShowActions] = useState(false)
  const [visibility, setVisibility] = useState('team')
  const [collabToasts, setCollabToasts] = useState([])
  const viewStartTime = useRef(Date.now())
  const lastCursorEmit = useRef(0)
  const lastSaveEmit = useRef(0)
  const editorRef = useRef(null)

  // Editor instance
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Start writing...',
      }),
    ],
    content: '',
    onUpdate: ({ editor }) => {
      editorRef.current = editor
    },
    onSelectionUpdate: ({ editor }) => {
      editorRef.current = editor
      // Broadcast cursor position
      if (moveCursor && pageId) {
        const now = Date.now()
        if (now - lastCursorEmit.current > 100) {
          lastCursorEmit.current = now
          const { from, to } = editor.state.selection
          moveCursor(pageId, { anchor: from, head: to })
        }
      }
    },
    onTransaction: () => {
      // Trigger re-render for toolbar button states
    }
  })

  // Socket: join/leave page room
  useEffect(() => {
    if (pageId && joinPage) joinPage(pageId)
    return () => { if (pageId && leavePage) leavePage(pageId) }
  }, [pageId, joinPage, leavePage])

  // Socket: listen for remote updates
  useEffect(() => {
    if (!editor) return
    const handleUpdate = (e) => {
      const { content, updatedBy } = e.detail
      editor.commands.setContent(content, false)
      addCollabToast(`${updatedBy.username} 更新了页面内容`)
    }
    const handleTitle = (e) => {
      const { title: newTitle, updatedBy } = e.detail
      setTitle(newTitle)
      addCollabToast(`${updatedBy.username} 重命名了页面`)
    }
    window.addEventListener('collab:update', handleUpdate)
    window.addEventListener('collab:title', handleTitle)
    return () => {
      window.removeEventListener('collab:update', handleUpdate)
      window.removeEventListener('collab:title', handleTitle)
    }
  }, [editor])

  // Load page data
  useEffect(() => {
    if (pageId) {
      fetchPage(pageId).then(page => {
        if (page?.space_id) {
          fetchSpace(page.space_id)
          fetchPages(page.space_id)
        }
      })
      viewStartTime.current = Date.now()
      useStore.getState().recordPageView?.(pageId)
    }
  }, [pageId])

  // Populate editor when page loads
  useEffect(() => {
    if (currentPage && editor) {
      setTitle(currentPage.title || '')
      setVisibility(currentPage.visibility || 'team')
      if (currentPage.content) {
        try {
          const content = typeof currentPage.content === 'string'
            ? JSON.parse(currentPage.content)
            : currentPage.content
          editor.commands.setContent(content, false)
        } catch {
          editor.commands.setContent(currentPage.content, false)
        }
      }
    }
  }, [currentPage, editor])

  // Broadcast title changes via socket
  const handleTitleChange = useCallback((newTitle) => {
    setTitle(newTitle)
    if (socketUpdate && pageId) {
      // Title is also emitted via socket
    }
  }, [socketUpdate, pageId])

  // Save page
  const savePage = useCallback(async () => {
    if (!currentPage || !editor) return
    setSaving(true)
    try {
      const content = JSON.stringify(editor.getJSON())
      await updatePage(currentPage.id, { title, content })
      setLastSaved(new Date())
      // Broadcast to collaborators
      if (socketUpdate && pageId) {
        const now = Date.now()
        if (now - lastSaveEmit.current > 2000) { // Rate limit: once per 2s
          lastSaveEmit.current = now
          socketUpdate(pageId, content, Date.now())
        }
      }
    } catch (err) {
      console.error('Save failed:', err)
    } finally {
      setSaving(false)
    }
  }, [currentPage, editor, title, updatePage, socketUpdate, pageId])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        savePage()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [savePage])

  // Collab toast helper
  const addCollabToast = (msg) => {
    const id = Date.now()
    setCollabToasts(prev => [...prev, { id, msg }])
    setTimeout(() => {
      setCollabToasts(prev => prev.filter(t => t.id !== id))
    }, 3000)
  }

  const handleExport = async (format) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/pages/${pageId}/export?format=${format}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${currentPage?.title || 'page'}.${format}`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Export failed:', err)
    }
  }

  const loadVersions = async () => {
    if (!pageId) return
    const data = await fetchVersions(pageId)
    setVersions(data)
    setVersionsOpen(true)
  }

  const handleRestore = async (versionId) => {
    if (confirm('Restore to this version? Current content will be overwritten.')) {
      const updated = await restoreVersion(pageId, versionId)
      setVersionsOpen(false)
      // Re-fetch page to get restored content and sync TipTap editor
      if (editor) {
        const page = await fetchPage(pageId)
        if (page?.content) {
          try {
            const content = typeof page.content === 'string'
              ? JSON.parse(page.content)
              : page.content
            editor.commands.setContent(content, false)
          } catch {
            editor.commands.setContent(page.content, false)
          }
        }
      }
    }
  }

  const handleDelete = () => {
    if (confirm('Delete this page? This cannot be undone.')) {
      deletePage(pageId)
      navigate(`/space/${currentPage?.space_id}`)
    }
  }

  // Collaborators for this page
  const pageCollaborators = (collaborators && pageId && collaborators[pageId]) || {}
  const collaboratorList = Object.values(pageCollaborators).filter(c => c.userId !== user?.id)

  if (!currentPage) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-secondary">Loading...</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Collab toasts */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2">
        {collabToasts.map(t => (
          <div key={t.id} className="bg-gray-900 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg fade-in">
            {t.msg}
          </div>
        ))}
      </div>

      {/* Collab avatars in top-right */}
      {collaboratorList.length > 0 && (
        <div className="absolute right-8 top-4 z-20 flex items-center gap-1">
          <span className="text-xs text-secondary mr-1">在线协作:</span>
          {collaboratorList.slice(0, 5).map((c, i) => (
            <div
              key={c.userId || i}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ring-2 ring-white"
              style={{ backgroundColor: c.color || '#7B61FF' }}
              title={c.username}
            >
              {c.username?.charAt(0).toUpperCase()}
            </div>
          ))}
          {collaboratorList.length > 5 && (
            <div className="w-7 h-7 rounded-full bg-gray-200 text-gray-600 text-xs font-bold flex items-center justify-center ring-2 ring-white">
              +{collaboratorList.length - 5}
            </div>
          )}
        </div>
      )}

      {/* Page Header */}
      <div className="flex-shrink-0 border-b border-border">
        <div className="max-w-4xl mx-auto px-8 py-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm text-secondary">
              <button
                onClick={() => navigate(`/space/${currentPage.space_id}`)}
                className="hover:text-primary transition-colors"
              >
                {currentPage.space_name}
              </button>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              <span className="text-text-primary">{title || 'Untitled'}</span>
            </div>

            <div className="flex items-center gap-3">
              {saving && (
                <span className="text-xs text-secondary flex items-center gap-1.5">
                  <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Saving...
                </span>
              )}
              {!saving && lastSaved && (
                <span className="text-xs text-secondary">Saved {lastSaved.toLocaleTimeString()}</span>
              )}

              {/* Actions menu */}
              <div className="relative">
                <button
                  onClick={() => setShowActions(!showActions)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                  </svg>
                </button>

                {showActions && (
                  <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-border rounded-xl shadow-card-hover py-1 z-10 fade-in">
                    <button onClick={() => { loadVersions(); setShowActions(false) }} className="w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors flex items-center gap-2">
                      <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      Version history
                    </button>
                    <button onClick={() => { handleExport('md'); setShowActions(false) }} className="w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors flex items-center gap-2">
                      <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      Export as Markdown
                    </button>
                    <button onClick={() => { handleExport('pdf'); setShowActions(false) }} className="w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors flex items-center gap-2">
                      <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                      Export as PDF
                    </button>
                    <button onClick={() => { savePage(); setShowActions(false) }} className="w-full text-left px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors flex items-center gap-2">
                      <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
                      Save page
                    </button>
                    <div className="border-t border-border my-1" />
                    <button onClick={() => { handleDelete(); setShowActions(false) }} className="w-full text-left px-3 py-2.5 text-sm text-error hover:bg-red-50 transition-colors flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      Delete page
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            onBlur={savePage}
            placeholder="Page title"
            className="w-full text-3xl font-bold text-text-primary outline-none bg-transparent font-display placeholder-secondary/50"
          />
        </div>

        {/* Toolbar */}
        <div className="border-t border-border">
          <div className="max-w-4xl mx-auto px-8">
            <div className="flex items-center gap-1 py-2">
              <ToolbarButton onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive('bold')} title="Bold (⌘B)">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 4h8a4 4 0 014 4 4 4 0 01-4 4H6z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 12h9a4 4 0 014 4 4 4 0 01-4 4H6z" /></svg>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive('italic')} title="Italic (⌘I)">
                <span className="text-sm font-semibold">I</span>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleStrike().run()} active={editor?.isActive('strike')} title="Strikethrough">
                <span className="text-sm font-semibold line-through">S</span>
              </ToolbarButton>

              <div className="w-px h-5 bg-border mx-1" />

              <ToolbarButton onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} active={editor?.isActive('heading', { level: 1 })} title="Heading 1">
                <span className="text-xs font-bold">H1</span>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} active={editor?.isActive('heading', { level: 2 })} title="Heading 2">
                <span className="text-xs font-bold">H2</span>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} active={editor?.isActive('heading', { level: 3 })} title="Heading 3">
                <span className="text-xs font-bold">H3</span>
              </ToolbarButton>

              <div className="w-px h-5 bg-border mx-1" />

              <ToolbarButton onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive('bulletList')} title="Bullet list">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h.01M8 6h12M4 12h.01M8 12h12M4 18h.01M8 18h12" /></svg>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive('orderedList')} title="Numbered list">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20h14M7 12h14M7 4h14M3 20h.01M3 12h.01M3 4h.01" /></svg>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleBlockquote().run()} active={editor?.isActive('blockquote')} title="Quote">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z"/></svg>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().toggleCodeBlock().run()} active={editor?.isActive('codeBlock')} title="Code block">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().setHorizontalRule().run()} title="Divider">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14" /></svg>
              </ToolbarButton>

              <div className="w-px h-5 bg-border mx-1" />

              <div className="flex items-center gap-1 ml-2">
                <span className="text-xs text-secondary">Visible:</span>
                <select
                  value={visibility}
                  onChange={async (e) => {
                    setVisibility(e.target.value)
                    await updatePage(currentPage.id, { visibility: e.target.value })
                  }}
                  className="text-xs border border-border rounded px-2 py-1 bg-white text-secondary focus:outline-none focus:border-primary"
                >
                  <option value="private">🔒 Private</option>
                  <option value="team">👥 Team</option>
                  <option value="public">🌍 Public</option>
                </select>
              </div>

              {pageId && <PageStats pageId={pageId} />}

              <div className="flex-1" />

              <ToolbarButton onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().undo()} title="Undo (⌘Z)">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
              </ToolbarButton>
              <ToolbarButton onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().redo()} title="Redo (⌘⇧Z)">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2m18-10l-6 6m6-6l-6-6" /></svg>
              </ToolbarButton>
            </div>
          </div>
        </div>
      </div>

      {/* Editor Content */}
      <div className="flex-1 overflow-y-auto relative">
        <div className="max-w-4xl mx-auto px-8 py-8">
          <EditorContent editor={editor} className="prose max-w-none" />
        </div>
      </div>

      {/* Comments */}
      {pageId && <CommentSection pageId={pageId} />}

      {/* Versions Panel */}
      {versionsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" onClick={() => setVersionsOpen(false)}>
          <div className="fixed inset-0 bg-black/40" />
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-border px-5 py-4 flex items-center justify-between">
              <h2 className="font-semibold text-text-primary font-display">Version History</h2>
              <button onClick={() => setVersionsOpen(false)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-5">
              {versions.length === 0 ? (
                <p className="text-sm text-secondary text-center py-8">No version history yet</p>
              ) : (
                <div className="space-y-3">
                  {versions.map((version) => (
                    <div key={version.id} className="p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-secondary">{new Date(version.created_at).toLocaleString()}</span>
                        <button onClick={() => handleRestore(version.id)} className="text-xs text-primary font-medium hover:underline">Restore</button>
                      </div>
                      <p className="text-sm text-text-secondary">Saved by {version.author_name}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ToolbarButton({ onClick, active, disabled, children, title }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
        active ? 'bg-primary/10 text-primary' : disabled ? 'text-gray-300 cursor-not-allowed' : 'text-secondary hover:bg-gray-100 hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  )
}
