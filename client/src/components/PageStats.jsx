import { useState, useEffect } from 'react'
import { useStore } from '../store'

export default function PageStats({ pageId }) {
  const { fetchPageStats, fetchPageViewers } = useStore()
  const [stats, setStats] = useState(null)
  const [viewers, setViewers] = useState([])
  const [showViewers, setShowViewers] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (pageId) {
      loadStats()
    }
  }, [pageId])

  const loadStats = async () => {
    try {
      const [statsData, viewersData] = await Promise.all([
        fetchPageStats(pageId),
        fetchPageViewers(pageId)
      ])
      setStats(statsData || { view_count: 0, unique_viewers: 0, last_viewed_at: null })
      setViewers(viewersData || [])
    } catch (e) {
      // Silently fail
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return null
    const date = new Date(dateStr)
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  if (!stats) return null

  return (
    <div className="flex items-center gap-3">
      {/* View count */}
      <div className="flex items-center gap-1.5 text-xs text-secondary" title={`${stats.view_count} 次浏览 · ${stats.unique_viewers} 位访客`}>
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
        <span className="font-medium">{stats.view_count || 0}</span>
      </div>

      {/* Last viewed */}
      {stats.last_viewed_at && (
        <div className="flex items-center gap-1.5 text-xs text-secondary">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>最近 {formatDate(stats.last_viewed_at)}</span>
        </div>
      )}

      {/* Viewers button */}
      {viewers.length > 0 && (
        <button
          onClick={() => setShowViewers(!showViewers)}
          className="flex items-center gap-1.5 text-xs text-secondary hover:text-primary transition-colors"
        >
          <div className="flex -space-x-1.5">
            {viewers.slice(0, 3).map((v, i) => (
              <div
                key={v.user_id || i}
                className="w-5 h-5 rounded-full bg-gradient-to-br from-primary/80 to-primary text-white text-[9px] font-bold flex items-center justify-center border border-white"
                title={v.username}
              >
                {v.username?.charAt(0).toUpperCase()}
              </div>
            ))}
            {viewers.length > 3 && (
              <div className="w-5 h-5 rounded-full bg-gray-200 text-gray-600 text-[9px] font-bold flex items-center justify-center border border-white">
                +{viewers.length - 3}
              </div>
            )}
          </div>
          {showViewers ? '隐藏' : '查看'}
        </button>
      )}

      {/* Viewers dropdown */}
      {showViewers && viewers.length > 0 && (
        <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-border rounded-xl shadow-card-hover py-1 z-30 fade-in">
          <div className="px-3 py-1.5 border-b border-border mb-1">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">浏览记录</span>
          </div>
          {viewers.map((v, i) => (
            <div key={v.user_id || i} className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 transition-colors">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/80 to-primary text-white text-xs font-semibold flex items-center justify-center flex-shrink-0">
                {v.username?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-text-primary truncate">{v.username}</p>
                <p className="text-xs text-secondary">
                  {v.view_count} 次 · {formatDate(v.last_viewed_at)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
