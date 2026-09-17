"use client"
import { useState, useEffect } from "react"
import { StickyNote, X, Send, Trash2 } from "lucide-react"

type Note = {
  id: string
  content: string
  created_at: string
  created_by: string | null
  users?: { full_name?: string } | null
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return mins + "m"
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return hrs + "h"
  const days = Math.floor(hrs / 24)
  return days + "d"
}

export default function QuickNotesButton() {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(false)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)

  useEffect(() => {
    fetch("/api/quick-notes/access")
      .then(res => (res.ok ? res.json() : { allowed: false }))
      .then(data => setAllowed(!!data.allowed))
      .catch(() => setAllowed(false))
  }, [])

  function loadNotes() {
    setLoading(true)
    fetch("/api/quick-notes")
      .then(res => (res.ok ? res.json() : { notes: [] }))
      .then(data => setNotes(data.notes || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (open) loadNotes()
  }, [open])

  async function handleAdd() {
    if (!text.trim() || sending) return
    setSending(true)
    try {
      const res = await fetch("/api/quick-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text.trim() }),
      })
      const data = await res.json()
      if (res.ok && data.note) {
        setNotes(prev => [data.note, ...prev])
        setText("")
      }
    } finally {
      setSending(false)
    }
  }

  async function handleDelete(id: string) {
    setNotes(prev => prev.filter(n => n.id !== id))
    await fetch("/api/quick-notes/" + id, { method: "DELETE" })
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleAdd()
    }
  }

  if (!allowed) return null

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-5 z-50 w-80 max-w-[calc(100vw-2.5rem)] bg-white rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden">
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-slate-100"
            style={{ background: "#1A56E8" }}
          >
            <p className="text-sm font-bold text-white flex items-center gap-2">
              <StickyNote className="h-4 w-4" /> Quick Notes
            </p>
            <button onClick={() => setOpen(false)} className="text-white/80 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 p-3 space-y-2">
            {loading && notes.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">Loading...</p>
            )}
            {!loading && notes.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">No notes yet</p>
            )}
            {notes.map(n => (
              <div key={n.id} className="group bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-slate-700 whitespace-pre-wrap break-words">{n.content}</p>
                  <button
                    onClick={() => handleDelete(n.id)}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 shrink-0 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {n.users?.full_name || "—"} · {timeAgo(n.created_at)}
                </p>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 p-2 flex items-end gap-2">
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a note..."
              rows={2}
              className="flex-1 resize-none text-sm px-2.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleAdd}
              disabled={!text.trim() || sending}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0 disabled:opacity-40"
              style={{ background: "#1A56E8" }}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center text-white hover:scale-105 transition-transform"
        style={{ background: "#1A56E8" }}
        aria-label="Quick Notes"
      >
        <StickyNote className="h-6 w-6" />
      </button>
    </>
  )
}
