import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function SpaceSelector() {
  const { spaces, fetchSpaces, setCurrentSpace, createSpace, currentSpaceId } = useStore()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newSpaceName, setNewSpaceName] = useState('')
  const [newSpaceIcon, setNewSpaceIcon] = useState('📁')
  const [createLoading, setCreateLoading] = useState(false)

  useEffect(() => {
    fetchSpaces()
  }, [])

  const handleSelectSpace = async (spaceId) => {
    setLoading(true)
    try {
      await setCurrentSpace(spaceId)
      navigate(`/space/${spaceId}`)
    } catch (err) {
      console.error('Failed to switch space:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSpace = async (e) => {
    e.preventDefault()
    if (!newSpaceName.trim()) return
    setCreateLoading(true)
    try {
      const space = await createSpace(newSpaceName.trim(), '', newSpaceIcon)
      navigate(`/space/${space.id}`)
    } catch (err) {
      console.error('Failed to create space:', err)
    } finally {
      setCreateLoading(false)
    }
  }

  const icons = ['📁', '🏠', '💼', '📊', '🚀', '💡', '🎯', '📝', '🗂️', '🔧', '🌐', '✨']

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg slide-up">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-primary to-primary-dark rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-white text-lg font-bold">KB</span>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-text-primary font-display">选择工作空间</h1>
          <p className="text-secondary mt-1 text-sm">选择一个空间继续，或创建新的工作空间</p>
        </div>

        {/* Space List */}
        <div className="bg-white rounded-2xl shadow-card p-6 mb-4">
          <h2 className="text-sm font-semibold text-secondary uppercase tracking-wider mb-3">我的空间</h2>
          
          {spaces.length === 0 ? (
            <p className="text-sm text-secondary py-4 text-center">你还没有加入任何空间</p>
          ) : (
            <div className="space-y-2">
              {spaces.map((space) => (
                <button
                  key={space.id}
                  onClick={() => handleSelectSpace(space.id)}
                  disabled={loading}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl border transition-all duration-200 text-left ${
                    currentSpaceId === space.id
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-primary/50 hover:bg-gray-50'
                  } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="text-2xl">{space.icon || '📁'}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-text-primary truncate">{space.name}</p>
                    <p className="text-xs text-secondary mt-0.5">
                      {space.page_count || 0} pages · {space.my_role === 'admin' ? '管理员' : space.my_role === 'editor' ? '编辑' : '查看'}
                    </p>
                  </div>
                  {currentSpaceId === space.id && (
                    <span className="text-primary text-sm font-medium">当前</span>
                  )}
                  {loading && currentSpaceId === space.id && (
                    <svg className="animate-spin w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Create New Space */}
        <div className="bg-white rounded-2xl shadow-card p-6">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-gray-50 transition-all duration-200 text-secondary hover:text-primary"
            >
              <span className="text-2xl">➕</span>
              <span className="font-medium">创建新空间</span>
            </button>
          ) : (
            <form onSubmit={handleCreateSpace} className="space-y-4">
              <h3 className="text-sm font-semibold text-secondary uppercase tracking-wider">新建空间</h3>
              
              {/* Icon picker */}
              <div>
                <label className="block text-xs font-medium text-secondary mb-2">选择图标</label>
                <div className="flex gap-2 flex-wrap">
                  {icons.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setNewSpaceIcon(icon)}
                      className={`w-10 h-10 text-xl rounded-lg border-2 transition-all ${
                        newSpaceIcon === icon ? 'border-primary bg-primary/10' : 'border-border hover:border-gray-300'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">空间名称</label>
                <input
                  type="text"
                  value={newSpaceName}
                  onChange={(e) => setNewSpaceName(e.target.value)}
                  placeholder="例如：产品团队、个人笔记"
                  className="input"
                  autoFocus
                  required
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setShowCreate(false); setNewSpaceName(''); setNewSpaceIcon('📁'); }}
                  className="flex-1 py-2.5 border border-border rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={createLoading || !newSpaceName.trim()}
                  className="flex-1 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
                >
                  {createLoading ? '创建中...' : '创建空间'}
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-secondary mt-4">
          {spaces.length > 0 && '你可以随时在侧边栏切换工作空间'}
        </p>
      </div>
    </div>
  )
}
