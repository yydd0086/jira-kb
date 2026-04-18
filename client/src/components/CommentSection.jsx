import { useState, useEffect, useRef } from 'react'
import { useStore } from '../store'

export default function CommentSection({ pageId }) {
  const { fetchComments, createComment, deleteComment, fetchUsers, user } = useStore()
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [replyTo, setReplyTo] = useState(null)
  const [showMentionPicker, setShowMentionPicker] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionUsers, setMentionUsers] = useState([])
  const [mentions, setMentions] = useState([])
  const textareaRef = useRef(null)
  const [commentCount, setCommentCount] = useState(0)

  useEffect(() => {
    loadComments()
  }, [pageId])

  const loadComments = async () => {
    setLoading(true)
    try {
      const data = await fetchComments(pageId)
      setComments(data || [])
      setCommentCount(countAll(data || []))
    } finally {
      setLoading(false)
    }
  }

  const countAll = (commentList) => {
    let count = 0
    const countRecursive = (list) => {
      for (const c of list) {
        count++
        if (c.replies?.length) countRecursive(c.replies)
      }
    }
    countRecursive(commentList)
    return count
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!newComment.trim()) return
    setSubmitting(true)
    try {
      await createComment(pageId, newComment.trim(), replyTo, mentions.map(m => m.id))
      setNewComment('')
      setReplyTo(null)
      setMentions([])
      await loadComments()
    } finally {
      setSubmitting(false)
    }
  }

  const handleReply = (comment) => {
    setReplyTo(comment)
    setNewComment(`@${comment.author_name} `)
    textareaRef.current?.focus()
  }

  const handleCancelReply = () => {
    setReplyTo(null)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSubmit(e)
    }
    if (e.key === 'Backspace' && newComment === `@${replyTo?.author_name} `) {
      setReplyTo(null)
    }
    // @ mention trigger
    if (e.key === '@') {
      setShowMentionPicker(true)
      setMentionQuery('')
    }
  }

  const handleMentionSelect = (selectedUser) => {
    if (!mentions.find(m => m.id === selectedUser.id)) {
      setMentions([...mentions, selectedUser])
    }
    setShowMentionPicker(false)
    setMentionQuery('')
    // Replace @query in text with the selected user
    const atIndex = newComment.lastIndexOf('@')
    if (atIndex !== -1) {
      const before = newComment.substring(0, atIndex)
      const after = newComment.substring(textareaRef.current?.selectionStart || newComment.length)
      setNewComment(before + `@${selectedUser.username} ` + after)
    }
  }

  const handleDelete = async (commentId) => {
    if (!confirm('删除这条评论？')) return
    await deleteComment(commentId)
    await loadComments()
  }

  const renderComment = (comment, isReply = false) => (
    <div key={comment.id} className={`${isReply ? 'ml-8 mt-2' : ''}`}>
      <div className="flex gap-3 group">
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/80 to-primary flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
          {comment.author_name?.charAt(0).toUpperCase() || '?'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-text-primary">{comment.author_name}</span>
            <span className="text-xs text-secondary">{formatTime(comment.created_at)}</span>
            {comment.updated_at !== comment.created_at && (
              <span className="text-xs text-gray-400">(已编辑)</span>
            )}
          </div>
          {/* Render content with @mentions highlighted */}
          <div className="text-sm text-text-secondary mt-0.5 leading-relaxed whitespace-pre-wrap">
            {renderContentWithMentions(comment.content, comment.mentions)}
          </div>
          <div className="flex items-center gap-3 mt-1">
            {!isReply && (
              <button
                onClick={() => handleReply(comment)}
                className="text-xs text-secondary hover:text-primary transition-colors"
              >
                回复
              </button>
            )}
            {(comment.created_by === user?.id || user?.role === 'admin') && (
              <button
                onClick={() => handleDelete(comment.id)}
                className="text-xs text-secondary hover:text-error transition-colors opacity-0 group-hover:opacity-100"
              >
                删除
              </button>
            )}
          </div>
          {/* Nested replies */}
          {comment.replies?.length > 0 && (
            <div className="mt-2 space-y-2">
              {comment.replies.map(reply => renderComment(reply, true))}
            </div>
          )}
        </div>
      </div>
    </div>
  )

  const renderContentWithMentions = (content, mentionsJson) => {
    let parsedMentions = []
    try {
      parsedMentions = JSON.parse(mentionsJson || '[]')
    } catch {}
    if (!parsedMentions.length) return content

    // Highlight @username mentions in content
    const parts = content.split(/(@\w+)/g)
    return parts.map((part, i) => {
      if (part.startsWith('@')) {
        return (
          <span key={i} className="text-primary font-medium bg-primary/5 px-1 rounded">
            {part}
          </span>
        )
      }
      return part
    })
  }

  const formatTime = (createdAt) => {
    const date = new Date(createdAt)
    const now = new Date()
    const diffMs = now - date
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    if (diffMins < 1) return '刚刚'
    if (diffMins < 60) return `${diffMins}分钟前`
    if (diffHours < 24) return `${diffHours}小时前`
    if (diffDays < 7) return `${diffDays}天前`
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="border-t border-border mt-6">
      {/* Toggle header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-6 py-3 hover:bg-gray-50/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-text-primary">💬 评论</span>
          {commentCount > 0 && (
            <span className="text-xs bg-gray-100 text-secondary px-2 py-0.5 rounded-full">
              {commentCount}
            </span>
          )}
        </div>
        <svg
          className={`w-4 h-4 text-secondary transition-transform ${expanded ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-6 pb-6 fade-in">
          {/* Comment list */}
          {loading ? (
            <div className="text-center py-8 text-sm text-secondary">加载中...</div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8 text-sm text-secondary">
              <p>还没有评论</p>
              <p className="text-xs mt-1">来发表第一条评论吧</p>
            </div>
          ) : (
            <div className="space-y-4 mb-6">
              {comments.map(comment => renderComment(comment))}
            </div>
          )}

          {/* New comment form */}
          <form onSubmit={handleSubmit} className="relative">
            {replyTo && (
              <div className="mb-2 flex items-center gap-2 text-xs text-secondary bg-gray-50 rounded-lg px-3 py-2">
                <span>回复 @{replyTo.author_name}</span>
                <button type="button" onClick={handleCancelReply} className="ml-auto text-secondary hover:text-error">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="发表评论... (⌘Enter 发送，@ 提及用户)"
                rows={3}
                className="w-full px-4 py-3 border border-border rounded-xl text-sm resize-none focus:outline-none focus:border-primary transition-colors"
              />
              {/* Mention picker */}
              {showMentionPicker && (
                <MentionPicker
                  query={mentionQuery}
                  onSelect={handleMentionSelect}
                  onClose={() => setShowMentionPicker(false)}
                  showMentionPicker={showMentionPicker}
                />
              )}
            </div>
            <div className="flex items-center justify-between mt-2">
              <p className="text-xs text-secondary">⌘+Enter 发送 · @ 提及他人</p>
              <button
                type="submit"
                disabled={submitting || !newComment.trim()}
                className="btn-primary h-9 px-4 text-sm flex items-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    发送中...
                  </>
                ) : '发送'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

// Simple @mention user picker
function MentionPicker({ query, onSelect, onClose, showMentionPicker }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (query !== undefined) {
      searchUsers(query)
    }
  }, [query])

  useEffect(() => {
    if (!showMentionPicker) return
    const timer = setTimeout(() => {
      const handleClick = (e) => {
        if (ref.current && !ref.current.contains(e.target)) {
          onClose()
        }
      }
      document.addEventListener('mousedown', handleClick)
      return () => document.removeEventListener('mousedown', handleClick)
    }, 100)
    return () => clearTimeout(timer)
  }, [showMentionPicker, onClose])

  const searchUsers = async (q) => {
    setLoading(true)
    try {
      const { data } = await window.axios?.get('/api/users', { params: { search: q } }) ||
        await fetch(`/api/users?search=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }).then(r => r.json())
      setUsers(Array.isArray(data) ? data.slice(0, 5) : [])
    } catch {
      setUsers([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div ref={ref} className="absolute bottom-full left-0 mb-1 w-64 bg-white border border-border rounded-xl shadow-card z-50 overflow-hidden">
      {loading ? (
        <div className="px-3 py-2 text-xs text-secondary">搜索中...</div>
      ) : users.length === 0 ? (
        <div className="px-3 py-2 text-xs text-secondary">未找到用户</div>
      ) : (
        users.map(u => (
          <button
            key={u.id}
            onClick={() => onSelect(u)}
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 transition-colors text-left"
          >
            <div className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center">
              {u.username?.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm text-text-primary">{u.username}</p>
              <p className="text-xs text-secondary">{u.email}</p>
            </div>
          </button>
        ))
      )}
    </div>
  )
}
