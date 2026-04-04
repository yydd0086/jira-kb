import { useEffect, useState } from 'react'
import { useStore } from '../store'

const ACTION_LABELS = {
  create: { label: 'Created', color: 'text-green-600 bg-green-50' },
  update: { label: 'Updated', color: 'text-blue-600 bg-blue-50' },
  delete: { label: 'Deleted', color: 'text-red-600 bg-red-50' },
  view: { label: 'Viewed', color: 'text-gray-600 bg-gray-50' },
  export: { label: 'Exported', color: 'text-purple-600 bg-purple-50' },
}

const RESOURCE_LABELS = {
  page: 'Page',
  space: 'Space',
  user: 'User',
}

export default function AuditLog() {
  const { fetchAuditLogs } = useStore()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')

  useEffect(() => {
    loadLogs()
  }, [])

  const loadLogs = async () => {
    setLoading(true)
    try {
      const data = await fetchAuditLogs()
      setLogs(data)
    } catch (err) {
      console.error('Failed to load audit logs:', err)
    } finally {
      setLoading(false)
    }
  }

  const filteredLogs = filter
    ? logs.filter(l =>
        l.action.includes(filter) ||
        l.resource_type.includes(filter) ||
        l.username?.toLowerCase().includes(filter.toLowerCase())
      )
    : logs

  return (
    <div className="max-w-5xl mx-auto px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-text-primary font-display">操作审计日志</h1>
          <p className="text-sm text-secondary mt-1">查看所有页面操作记录</p>
        </div>
        <button
          onClick={loadLogs}
          className="px-3 py-2 text-sm border border-border rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          刷新
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        {['', 'create', 'update', 'delete', 'view', 'export'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === f
                ? 'bg-primary text-white'
                : 'bg-gray-100 text-secondary hover:bg-gray-200'
            }`}
          >
            {f === '' ? '全部' : (ACTION_LABELS[f]?.label || f)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-16 text-secondary">加载中...</div>
      ) : filteredLogs.length === 0 ? (
        <div className="text-center py-16 text-secondary">暂无记录</div>
      ) : (
        <div className="bg-white border border-border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-gray-50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-secondary uppercase tracking-wider">时间</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-secondary uppercase tracking-wider">用户</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-secondary uppercase tracking-wider">操作</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-secondary uppercase tracking-wider">资源</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-secondary uppercase tracking-wider">详情</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredLogs.map((log) => {
                const actionInfo = ACTION_LABELS[log.action] || { label: log.action, color: 'text-gray-600 bg-gray-50' }
                let details = {}
                try { details = JSON.parse(log.details || '{}') } catch {}
                return (
                  <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-sm text-secondary whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('zh-CN')}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-primary">
                      {log.username || log.user_id}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${actionInfo.color}`}>
                        {actionInfo.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-secondary">
                      {RESOURCE_LABELS[log.resource_type] || log.resource_type}
                      {log.resource_id && (
                        <span className="ml-1 text-xs opacity-60">#{log.resource_id.slice(0, 8)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-secondary">
                      {details.title && <span className="font-medium text-text-primary">{details.title}</span>}
                      {details.format && <span className="ml-1 text-xs uppercase">{details.format}</span>}
                      {details.visibility && <span className="ml-1 text-xs">{details.visibility}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
