import { useState, useEffect } from 'react'
import { useStore } from '../store'

export default function StatsPanel({ spaceId }) {
  const { fetchSpaceStats, pages } = useStore()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (spaceId) {
      loadStats()
    }
  }, [spaceId])

  const loadStats = async () => {
    setLoading(true)
    try {
      const data = await fetchSpaceStats(spaceId)
      setStats(data || { totalViews: 0, totalPages: 0 })
    } catch (e) {
      setStats({ totalViews: 0, totalPages: 0 })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-border p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-gray-200 rounded w-1/2" />
          <div className="h-4 bg-gray-200 rounded w-1/3" />
        </div>
      </div>
    )
  }

  if (!stats) return null

  return (
    <div className="bg-white rounded-xl border border-border overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border bg-gray-50/50">
        <h3 className="font-semibold text-sm text-text-primary flex items-center gap-2">
          <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          空间统计
        </h3>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 gap-px bg-border">
        <div className="bg-white p-4 text-center">
          <p className="text-2xl font-bold text-primary">{stats.totalViews || 0}</p>
          <p className="text-xs text-secondary mt-1">总浏览量</p>
        </div>
        <div className="bg-white p-4 text-center">
          <p className="text-2xl font-bold text-primary">{stats.totalPages || 0}</p>
          <p className="text-xs text-secondary mt-1">总页面数</p>
        </div>
      </div>

      {/* Hot Pages - placeholder based on page order */}
      {pages.length > 0 && (
        <div className="px-5 py-4 border-t border-border">
          <p className="text-xs font-semibold text-secondary uppercase tracking-wider mb-3">
            热门页面
          </p>
          <div className="space-y-2">
            {pages.slice(0, 5).map((page, i) => (
              <div
                key={page.id}
                className="flex items-center gap-3 py-1.5 hover:bg-gray-50 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
                onClick={() => window.location.href = `/page/${page.id}`}
              >
                <span className={`w-5 h-5 rounded text-xs font-bold flex items-center justify-center flex-shrink-0 ${
                  i === 0 ? 'bg-primary text-white' :
                  i === 1 ? 'bg-primary/70 text-white' :
                  i === 2 ? 'bg-primary/40 text-primary' :
                  'bg-gray-100 text-secondary'
                }`}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text-primary truncate">{page.title || 'Untitled'}</p>
                </div>
                <span className="text-xs text-secondary">📄</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Refresh button */}
      <div className="px-5 py-3 border-t border-border">
        <button
          onClick={loadStats}
          className="w-full text-xs text-secondary hover:text-primary transition-colors py-1"
        >
          刷新统计
        </button>
      </div>
    </div>
  )
}
