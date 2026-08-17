"use client"
import { useState, useEffect } from "react"
import { MapPin, Plus, Trash2, Star, ChevronDown, ChevronUp } from "lucide-react"

interface Property {
  id: string
  address: string
  city: string
  state: string
  zip: string
  access_notes: string | null
  lock_code: string | null
  is_primary: boolean
}

export function AddressSection({ customerId }: { customerId: string }) {
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const [form, setForm] = useState({
    address: "", city: "", state: "CA", zip: "",
    access_notes: "", lock_code: "", is_primary: false,
  })

  function setField(field: string, value: string | boolean) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function load() {
    const res = await fetch(`/api/customers/${customerId}/addresses`)
    const data = await res.json()
    setProperties(data.properties || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [customerId])

  async function handleAdd() {
    if (!form.address.trim()) return
    setSaving(true)
    try {
      const res = await fetch(`/api/customers/${customerId}/addresses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) throw new Error("Failed to add address")
      setForm({ address: "", city: "", state: "CA", zip: "", access_notes: "", lock_code: "", is_primary: false })
      setAdding(false)
      await load()
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(propertyId: string) {
    setDeleting(propertyId)
    try {
      await fetch(`/api/customers/${customerId}/addresses`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId }),
      })
      setProperties(prev => prev.filter(p => p.id !== propertyId))
    } finally {
      setDeleting(null)
    }
  }

  const inputClass = "w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  if (loading) return null

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">
          Addresses ({properties.length})
        </h2>
        <button onClick={() => setAdding(!adding)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
          style={{ background: "#1A56E8" }}>
          <Plus className="h-3.5 w-3.5" />
          Add Address
        </button>
      </div>

      {/* Add address form */}
      {adding && (
        <div className="border border-blue-200 rounded-xl bg-blue-50 p-4 space-y-3">
          <p className="text-xs font-bold text-blue-700 uppercase tracking-wide">New Address</p>
          <input type="text" placeholder="Street address *"
            value={form.address} onChange={e => setField("address", e.target.value)}
            className={inputClass} />
          <div className="grid grid-cols-3 gap-2">
            <input type="text" placeholder="City"
              value={form.city} onChange={e => setField("city", e.target.value)}
              className={inputClass} />
            <input type="text" placeholder="State"
              value={form.state} onChange={e => setField("state", e.target.value)}
              className={inputClass} />
            <input type="text" placeholder="ZIP"
              value={form.zip} onChange={e => setField("zip", e.target.value)}
              className={inputClass} />
          </div>
          <input type="text" placeholder="Access notes (gate code, etc.)"
            value={form.access_notes} onChange={e => setField("access_notes", e.target.value)}
            className={inputClass} />
          <input type="text" placeholder="Lock code"
            value={form.lock_code} onChange={e => setField("lock_code", e.target.value)}
            className={inputClass} />
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_primary}
              onChange={e => setField("is_primary", e.target.checked)}
              className="w-4 h-4 rounded accent-blue-600" />
            <span className="text-sm text-slate-600">Set as primary address</span>
          </label>
          <div className="flex gap-2">
            <button onClick={() => setAdding(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 border border-slate-200 bg-white">
              Cancel
            </button>
            <button onClick={handleAdd} disabled={saving || !form.address.trim()}
              className="flex-1 py-2 rounded-lg text-xs font-semibold text-white"
              style={{ background: "#1A56E8", opacity: saving ? 0.7 : 1 }}>
              {saving ? "Saving..." : "Save Address"}
            </button>
          </div>
        </div>
      )}

      {/* Address list */}
      {properties.length === 0 && !adding ? (
        <div className="text-center py-6 text-slate-300">
          <MapPin className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No addresses yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {properties.map(prop => (
            <div key={prop.id}
              className={"rounded-xl border overflow-hidden " + (prop.is_primary ? "border-blue-200 bg-blue-50/30" : "border-slate-200 bg-white")}>
              <div className="flex items-center gap-3 p-3">
                <MapPin className={"h-4 w-4 shrink-0 " + (prop.is_primary ? "text-blue-500" : "text-slate-400")} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800 truncate">{prop.address}</p>
                    {prop.is_primary && (
                      <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700 shrink-0">
                        <Star className="h-2.5 w-2.5" /> Primary
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{prop.city}{prop.state ? ", " + prop.state : ""} {prop.zip}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setExpandedId(expandedId === prop.id ? null : prop.id)}
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100">
                    {expandedId === prop.id
                      ? <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      : <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
                  </button>
                  <button onClick={() => handleDelete(prop.id)} disabled={deleting === prop.id}
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                  </button>
                </div>
              </div>

              {expandedId === prop.id && (
                <div className="px-3 pb-3 space-y-1.5 text-xs text-slate-500">
                  {prop.access_notes && (
                    <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-2">
                      <span className="shrink-0">🔑</span>
                      <span>{prop.access_notes}</span>
                    </div>
                  )}
                  {prop.lock_code && (
                    <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-2.5 py-2">
                      <span>🔒 Lock code:</span>
                      <span className="font-mono font-bold text-slate-700">{prop.lock_code}</span>
                    </div>
                  )}
                  {!prop.access_notes && !prop.lock_code && (
                    <p className="text-slate-300 italic px-1">No access notes</p>
                  )}
                  <a href={"https://maps.google.com/?q=" + encodeURIComponent(prop.address + " " + prop.city + " " + prop.state)}
                    target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline px-1">
                    Open in Google Maps →
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
