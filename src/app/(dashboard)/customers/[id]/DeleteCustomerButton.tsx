"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"

export function DeleteCustomerButton({ customerId, customerName }: { customerId: string, customerName: string }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    try {
      const res = await fetch(`/api/customers/${customerId}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      router.push("/customers")
      router.refresh()
    } catch (err: any) {
      alert("Error deleting customer: " + err.message)
      setDeleting(false)
      setConfirming(false)
    }
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
        <span className="text-xs text-red-700 font-medium">Delete {customerName}?</span>
        <button onClick={handleDelete} disabled={deleting}
          className="text-xs font-bold text-white bg-red-600 px-2 py-0.5 rounded">
          {deleting ? "..." : "Yes"}
        </button>
        <button onClick={() => setConfirming(false)}
          className="text-xs font-semibold text-slate-500">
          Cancel
        </button>
      </div>
    )
  }

  return (
    <button onClick={() => setConfirming(true)}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 border border-red-200 hover:bg-red-50 transition-colors">
      <Trash2 className="h-3.5 w-3.5" />
      Delete
    </button>
  )
}