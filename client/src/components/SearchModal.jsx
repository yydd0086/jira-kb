import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function SearchModal({ open, onClose }) {
  const { search, searchResults } = useStore()
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const debounceRef = useRef(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      search(query)
    }, 200)
    return () => clearTimeout(debounceRef.current)
  }, [query])

  const handleSelect = (page) => {
    navigate(`/page/${page.id}`)
    onClose()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]" onClick={onClose}>
      <div className="fixed inset-0 bg-black/40" />
      <div
        className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <svg className="w-5 h-5 text-secondary flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages..."
            className="flex-1 outline-none text-text-primary placeholder-secondary text-sm"
          />
          <kbd className="text-xs text-secondary bg-gray-100 px-1.5 py-0.5 rounded border border-border font-medium">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto">
          {query && searchResults.length === 0 && (
            <div className="px-5 py-10 text-center text-secondary">
              <p className="text-sm">No pages found</p>
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="py-2">
              <p className="px-5 py-1.5 text-xs text-secondary font-medium uppercase tracking-wider">
                {searchResults.length} results
              </p>
              {searchResults.map((result) => (
                <button
                  key={result.id}
                  onClick={() => handleSelect(result)}
                  className="w-full text-left px-5 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm">📄</span>
                    <span className="font-medium text-text-primary text-sm">{result.title || 'Untitled'}</span>
                  </div>
                  <p className="text-xs text-secondary pl-6 line-clamp-1">
                    {result.space_name} · {result.updated_at ? new Date(result.updated_at).toLocaleDateString() : ''}
                  </p>
                </button>
              ))}
            </div>
          )}

          {!query && (
            <div className="px-5 py-10 text-center text-secondary">
              <p className="text-sm">Type to search pages</p>
              <p className="text-xs mt-1">Search by title or content</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
