/**
 * CollabCursors - Shows remote collaborators' cursors over the editor
 * Works with TipTap editor by listening to selection changes
 */
import { useEffect, useRef, useState } from 'react'

export default function CollabCursors({ editor, pageId, cursors, userId }) {
  const containerRef = useRef(null)
  const [remoteCursors, setRemoteCursors] = useState([])

  useEffect(() => {
    if (!cursors || !editor) return

    // Filter out own cursor and build list
    const others = Object.entries(cursors)
      .filter(([uid]) => uid !== userId)
      .map(([uid, data]) => ({ userId: uid, ...data }))

    setRemoteCursors(others)
  }, [cursors, userId, editor])

  if (!editor || remoteCursors.length === 0) return null

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-10"
      style={{ overflow: 'hidden' }}
    >
      {remoteCursors.map(({ userId: uid, username, color }) => (
        <RemoteCursor
          key={uid}
          username={username}
          color={color}
          editor={editor}
        />
      ))}
    </div>
  )
}

function RemoteCursor({ username, color, editor }) {
  const cursorRef = useRef(null)
  const labelRef = useRef(null)

  useEffect(() => {
    if (!editor) return

    let rafId

    const updateCursor = () => {
      if (!editor.state) return

      const { from } = editor.state.selection
      if (from === undefined) return

      // Get cursor DOM position using TipTap's built-in method
      const coords = editor.view.coordsAtPos(from)
      const editorRect = editor.view.dom.getBoundingClientRect()

      if (coords && editorRect && cursorRef.current && labelRef.current) {
        const x = coords.left - editorRect.left + editor.view.dom.scrollLeft
        const y = coords.top - editorRect.top + editor.view.dom.scrollTop

        cursorRef.current.style.left = `${x}px`
        cursorRef.current.style.top = `${y}px`
        labelRef.current.style.left = `${x}px`
        labelRef.current.style.top = `${y - 20}px`
      }

      rafId = requestAnimationFrame(updateCursor)
    }

    rafId = requestAnimationFrame(updateCursor)

    return () => cancelAnimationFrame(rafId)
  }, [editor])

  return (
    <>
      {/* Cursor line */}
      <div
        ref={cursorRef}
        className="absolute w-0.5 transition-all duration-75"
        style={{
          backgroundColor: color,
          height: '1.2em',
          transform: 'translateX(-1px)'
        }}
      />
      {/* Name label */}
      <div
        ref={labelRef}
        className="absolute px-1.5 py-0.5 rounded text-xs font-medium text-white whitespace-nowrap"
        style={{
          backgroundColor: color,
          transform: 'translateY(-100%)',
          fontSize: '11px',
          lineHeight: 1.2
        }}
      >
        {username}
      </div>
    </>
  )
}
