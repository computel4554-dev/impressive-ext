"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"

export default function SubToggle({ id, initial }: { id: string; initial: boolean }) {
  const router = useRouter()
  const [on, setOn] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function toggle() {
    const next = !on
    setBusy(true)
    setFailed(false)
    setOn(next)
    try {
      const res = await fetch("/api/technicians/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_subcontractor: next }),
      })
      if (!res.ok) throw new Error("save failed")
      router.refresh()
    } catch {
      setOn(!next)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={busy}
      title="Mark this technician as a sub contractor to track what you owe them"
      className={"mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors " +
        (on ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-white text-slate-400 border-slate-200 hover:border-slate-300")}>
      <span className={"w-1.5 h-1.5 rounded-full " + (on ? "bg-amber-500" : "bg-slate-300")}></span>
      {failed ? "Could not save" : on ? "Sub Contractor" : "Mark as Sub Contractor"}
    </button>
  )
}
