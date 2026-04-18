import { useState, useEffect } from 'react'
import { useStore } from '../store'

const DEFAULT_TEMPLATES = [
  { id: 'blank', name: '空白页', icon: '📄', description: '从一个空白页面开始', content: { type: 'doc', content: [{ type: 'paragraph' }] } }
]

export default function CreatePageModal({ spaceId, parentId, onClose, onCreated }) {
  const { fetchTemplates, createPage } = useStore()
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES)
  const [title, setTitle] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('blank')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState('templates') // 'templates' | 'blank'

  useEffect(() => {
    loadTemplates()
  }, [spaceId])

  const loadTemplates = async () => {
    setLoading(true)
    try {
      const data = await fetchTemplates(spaceId)
      // Merge with default blank template
      const systemTemplates = (data || []).filter(t => t.is_system || !t.space_id)
      const formatted = systemTemplates.map(t => ({
        id: t.id,
        name: t.name,
        icon: t.icon,
        description: t.description,
        content: t.content
      }))
      setTemplates([{ id: 'blank', name: '空白页', icon: '📄', description: '从一个空白页面开始', content: null }, ...formatted])
      setSelectedTemplate(formatted[0]?.id || 'blank')
    } catch (e) {
      // Use defaults
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e) => {
    e?.preventDefault()
    if (!title.trim()) return
    setCreating(true)
    try {
      const page = await createPage(spaceId, title.trim(), parentId, selectedTemplate !== 'blank' ? selectedTemplate : null)
      onCreated?.(page)
      onClose?.()
    } finally {
      setCreating(false)
    }
  }

  const selectedTpl = templates.find(t => t.id === selectedTemplate)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="fixed inset-0 bg-black/40" />
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-gray-50/50">
          <h2 className="text-lg font-semibold text-text-primary font-display">创建页面</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex" style={{ height: '480px' }}>
          {/* Left: Template list */}
          <div className="w-56 border-r border-border bg-gray-50/30 overflow-y-auto">
            {/* Tab switcher */}
            <div className="flex border-b border-border">
              <button
                onClick={() => setTab('templates')}
                className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                  tab === 'templates' ? 'text-primary border-b-2 border-primary bg-white' : 'text-secondary hover:text-text-primary'
                }`}
              >
                模板
              </button>
              <button
                onClick={() => setTab('blank')}
                className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                  tab === 'blank' ? 'text-primary border-b-2 border-primary bg-white' : 'text-secondary hover:text-text-primary'
                }`}
              >
                空白页
              </button>
            </div>

            {tab === 'templates' && (
              <div className="p-2 space-y-1">
                {loading ? (
                  <div className="text-center py-8 text-xs text-secondary">加载中...</div>
                ) : (
                  templates.filter(t => t.id !== 'blank').map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => setSelectedTemplate(tpl.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center gap-3 ${
                        selectedTemplate === tpl.id
                          ? 'bg-primary/10 border border-primary/20 shadow-sm'
                          : 'hover:bg-white border border-transparent'
                      }`}
                    >
                      <span className="text-xl flex-shrink-0">{tpl.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium truncate ${selectedTemplate === tpl.id ? 'text-primary' : 'text-text-primary'}`}>
                          {tpl.name}
                        </p>
                        {tpl.description && (
                          <p className="text-xs text-secondary truncate mt-0.5">{tpl.description}</p>
                        )}
                      </div>
                      {selectedTemplate === tpl.id && (
                        <svg className="w-4 h-4 text-primary flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            {tab === 'blank' && (
              <div className="p-2">
                <div
                  onClick={() => setSelectedTemplate('blank')}
                  className={`w-full text-left px-3 py-3 rounded-xl transition-all cursor-pointer ${
                    selectedTemplate === 'blank'
                      ? 'bg-primary/10 border border-primary/20'
                      : 'hover:bg-white border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">📄</span>
                    <div>
                      <p className={`text-sm font-medium ${selectedTemplate === 'blank' ? 'text-primary' : 'text-text-primary'}`}>空白页</p>
                      <p className="text-xs text-secondary mt-0.5">从一个空白页面开始</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Preview + title */}
          <div className="flex-1 flex flex-col">
            {/* Template preview */}
            <div className="flex-1 overflow-hidden p-6">
              {selectedTpl ? (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-3xl">{selectedTpl.icon}</span>
                    <div>
                      <h3 className="font-semibold text-text-primary">{selectedTpl.name}</h3>
                      {selectedTpl.description && (
                        <p className="text-sm text-secondary mt-0.5">{selectedTpl.description}</p>
                      )}
                    </div>
                  </div>
                  {selectedTpl.id !== 'blank' && (
                    <div className="bg-gray-50 rounded-xl p-4 border border-border/50">
                      <p className="text-xs font-semibold text-secondary uppercase tracking-wider mb-2">模板内容预览</p>
                      <div className="text-sm text-text-secondary space-y-1">
                        <p className="font-medium text-text-primary">📌 标题示例</p>
                        <p className="leading-relaxed text-xs">
                          模板包含预定义的标题结构、项目符号和内容布局，可直接使用。
                        </p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-secondary text-sm">
                  选择一个模板
                </div>
              )}
            </div>

            {/* Title input + create */}
            <div className="border-t border-border p-6">
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1.5">页面标题</label>
                  <input
                    autoFocus
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="输入页面标题..."
                    className="input"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCreate()
                      if (e.key === 'Escape') onClose()
                    }}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-secondary flex-1"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !title.trim()}
                    className="btn-primary flex-1"
                  >
                    {creating ? '创建中...' : '创建页面'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
