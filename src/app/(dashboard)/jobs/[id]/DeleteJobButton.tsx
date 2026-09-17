"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"

export function DeleteJobButton({ jobId, jobNumber }: { jobId: string, jobNumber: string }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    try {
      const res = await fetch("/api/jobs/" + jobId, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      router.push("/jobs")
      router.refresh()
    } catch (err: any) {
      alert("Error: " + err.message)
      setDeleting(false)
      setConfirming(false)
    }
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
        <span className="text-sm text-red-700 font-medium flex-1">Delete {jobNumber}?</span>
        <button onClick={handleDelete} disabled={deleting}
          className="text-xs font-bold text-white bg-red-600 px-3 py-1.5 rounded-lg">
          {deleting ? "..." : "Yes, Delete"}
        </button>
        <button onClick={() => setConfirming(false)}
          className="text-xs font-semibold text-slate-500 px-2">
          Cancel
        </button>
      </div>
    )
  }

  return (
    <button onClick={() => setConfirming(true)}
      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 transition-colors">
      <Trash2 className="h-4 w-4" />
      Delete Cancelled Job
    </button>
  )
}