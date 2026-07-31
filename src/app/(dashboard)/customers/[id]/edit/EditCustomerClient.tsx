"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

export default function EditCustomerClient({ customer, properties }: { customer: any, properties: any[] }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")

  const [form, setForm] = useState({
    name: customer.name || "",
    customer_type: customer.customer_type || "residential",
    email: customer.email || "",
    phone_primary: customer.phone_primary || "",
    phone_secondary: customer.phone_secondary || "",
    internal_notes: customer.internal_notes || "",
    account_status: customer.account_status || "active",
  })

  const primaryProp = properties.find(p => p.is_primary) || properties[0]
  const [propForm, setPropForm] = useState({
    address: primaryProp?.address || "",
    city: primaryProp?.city || "",
    state: primaryProp?.state || "CA",
    zip: primaryProp?.zip || "",
    access_notes: primaryProp?.access_notes || "",
    lock_code: primaryProp?.lock_code || "",
  })

  function setField(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function setPropField(field: string, value: string) {
    setPropForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleSave() {
    setSaving(true)
    setError("")
    try {
      const res = await fetch(`/api/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer: form, property: propForm, propertyId: primaryProp?.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSaved(true)
      setTimeout(() => {
        router.push(`/customers/${customer.id}`)
        router.refresh()
      }, 1000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const inputClass = "w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
  const labelClass = "block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide"

  return (
    <div className="p-6 max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()}
          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Edit Customer</h1>
          <p className="text-sm text-slate-500 mt-0.5">{customer.name}</p>
        </div>
      </div>

      {/* Contact Info */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide">Contact Info</h2>
        <div>
          <label className={labelClass}>Full Name *</label>
          <input type="text" value={form.name} onChange={e => setField("name", e.target.value)}
            className={inputClass} placeholder="Customer name" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Type</label>
            <select value={form.customer_type} onChange={e => setField("customer_type", e.target.value)} className={inputClass}>
              <option value="residential">Residential</option>
              <option value="commercial">Commercial</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Status</label>
            <select value={form.account_status} onChange={e => setField("account_status", e.target.value)} className={inputClass}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Primary Phone</label>
            <input type="tel" value={form.phone_primary} onChange={e => setField("phone_primary", e.target.value)}
              className={inputClass} placeholder="(951) 555-0000" />
          </div>
          <div>
            <label className={labelClass}>Secondary Phone</label>
            <input type="tel" value={form.phone_secondary} onChange={e => setField("phone_secondary", e.target.value)}
              className={inputClass} placeholder="(951) 555-0001" />
          </div>
        </div>
        <div>
          <label className={labelClass}>Email</label>
          <input type="email" value={form.email} onChange={e => setField("email", e.target.value)}
            className={inputClass} placeholder="email@example.com" />
        </div>
      </div>

      {/* Property */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide">Service Address</h2>
        <div>
          <label className={labelClass}>Address</label>
          <input type="text" value={propForm.address} onChange={e => setPropField("address", e.target.value)}
            className={inputClass} placeholder="123 Main St" />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-1">
            <label className={labelClass}>City</label>
            <input type="text" value={propForm.city} onChange={e => setPropField("city", e.target.value)}
              className={inputClass} placeholder="Ontario" />
          </div>
          <div>
            <label className={labelClass}>State</label>
            <input type="text" value={propForm.state} onChange={e => setPropField("state", e.target.value)}
              className={inputClass} placeholder="CA" />
          </div>
          <div>
            <label className={labelClass}>ZIP</label>
            <input type="text" value={propForm.zip} onChange={e => setPropField("zip", e.target.value)}
              className={inputClass} placeholder="91762" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>🔑 Access Notes</label>
            <textarea value={propForm.access_notes} onChange={e => setPropField("access_notes", e.target.value)}
              className={inputClass} rows={2}
              placeholder="Gate code, pets, ring doorbell..." />
          </div>
          <div>
            <label className={labelClass}>🔒 Lock Code</label>
            <input type="text" value={propForm.lock_code} onChange={e => setPropField("lock_code", e.target.value)}
              className={inputClass} placeholder="e.g. 4821" />
          </div>
        </div>
      </div>

      {/* Internal Notes */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide mb-4">Internal Notes</h2>
        <textarea value={form.internal_notes} onChange={e => setField("internal_notes", e.target.value)}
          className={inputClass} rows={3}
          placeholder="Notes visible only to the office..." />
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      <div className="flex gap-3">
        <button type="button" onClick={() => router.back()}
          className="px-5 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 bg-white">
          Cancel
        </button>
        <button onClick={handleSave} disabled={saving}
          className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white"
          style={{ background: saved ? "#16a34a" : "#1A56E8", opacity: saving ? 0.7 : 1 }}>
          {saving ? "Saving..." : saved ? "✓ Saved!" : "Save Changes"}
        </button>
      </div>
    </div>
  )
}