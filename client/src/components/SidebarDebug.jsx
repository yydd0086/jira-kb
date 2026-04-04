import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

export default function SidebarDebug({ open }) {
  const { spaces, fetchSpaces, currentSpace, pages, fetchPages, createPage, deletePage } = useStore()
  const { spaceId } = useParams()
  const navigate = useNavigate()
  const [debug, setDebug] = useState({ spaces: 0, pages: 0, spaceId, open })

  useEffect(() => { fetchSpaces() }, [])
  useEffect(() => {
    if (spaceId) fetchPages(spaceId)
  }, [spaceId])
  useEffect(() => {
    setDebug({ spaces: spaces.length, pages: pages.length, spaceId, open })
  }, [spaces, pages, spaceId, open])

  return (
    <div className="bg-red-50 border-2 border-red-400 p-4 text-xs font-mono">
      <b className="text-red-700">🔴 Sidebar Debug:</b>
      <div>spaces: {debug.spaces} | pages: {debug.pages} | spaceId: {debug.spaceId || 'none'} | open: {String(debug.open)}</div>
    </div>
  )
}
