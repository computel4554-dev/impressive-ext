"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, MapPin, Phone, Clock } from "lucide-react"
import { PhotosSection } from "./PhotosSection"
import { AdminPhotoUpload } from "./AdminPhotoUpload"

const statusOptions = [
  { value: "pending",        label: "Pending",        color: "bg-yellow-100 text-yellow-800 border-yellow-300" },
  { value: "scheduled",      label: "Scheduled",      color: "bg-blue-100 text-blue-800 border-blue-300" },
  { value: "in_progress",    label: "In Progress",    color: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  { value: "completed",      label: "Completed",      color: "bg-green-100 text-green-800 border-green-300" },
  { value: "cancelled",      label: "Cancelled",      color: "bg-red-100 text-red-800 border-red-300" },
  { value: "needs_followup", label: "Needs Follow-up",color: "bg-orange-100 text-orange-800 border-orange-300" },
  { value: "rescheduled",    label: "Rescheduled",    color: "bg-purple-100 text-purple-800 border-purple-300" },
]

const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents",
}

function toLocalDate(isoString: string) {
  if (!isoString) return ""
  const d = new Date(isoString)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
}

function toLocalTime(isoString: string) {
  if (!isoString) return ""
  const d = new Date(isoString)
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`
}

function formatDisplay(isoString: string) {
  if (!isoString) return { date: "", time: "" }
  const d = new Date(isoString)
  return {
    date: d.toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric" }),
    time: d.toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit" }),
  }
}

export default function JobDetailClient({ job, technicians }: { job: any, technicians: any[] }) {
  const router = useRouter()
  const [status, setStatus] = useState(job.status)
  const [techId, setTechId] = useState(job.technicians?.id || "")
  const [notes, setNotes] = useState(job.office_notes || "")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")
  const [duration, setDuration] = useState(String(job.estimated_duration_min || 60))

  // These are set client-side only to avoid timezone mismatch
  const [schedDate, setSchedDate] = useState("")
  const [schedTime, setSchedTime] = useState("")
  const [displayAt, setDisplayAt] = useState(job.scheduled_at)

  // Run only in browser to get correct local timezone
  useEffect(() => {
    if (job.scheduled_at) {
      setSchedDate(toLocalDate(job.scheduled_at))
      setSchedTime(toLocalTime(job.scheduled_at))
    }
  }, [job.scheduled_at])

  const currentStatus = statusOptions.find(s => s.value === status)
  const customer = job.customers as any
  const property = job.customer_properties as any
  const display = formatDisplay(displayAt)

  async function handleSave() {
    setSaving(true)
    setError("")
    try {
      let scheduledAt = job.scheduled_at
      if (schedDate && schedTime) {
        // Simple local time → UTC conversion, runs in browser
        scheduledAt = new Date(`${schedDate}T${schedTime}:00`).toISOString()
      }

      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          technician_id: techId || null,
          office_notes: notes,
          scheduled_at: scheduledAt,
          estimated_duration_min: parseInt(duration),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setDisplayAt(scheduledAt)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const inputClass = "w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
  const labelClass = "block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide"

  return (
    <div className="p-6 max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()}
          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-slate-900">{job.job_number}</h1>
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${currentStatus?.color || "bg-slate-100 text-slate-600"}`}>
              {currentStatus?.label || status}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{serviceLabels[job.service_type] || job.service_type}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Customer</h2>
          <p className="font-bold text-slate-900 text-lg">{customer?.name}</p>
          {customer?.phone_primary && (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {customer.phone_primary}
            </div>
          )}
          {property?.address && (
            <div className="flex items-start gap-2 text-sm text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
              <span>{property.address}, {property.city} {property.state}</span>
            </div>
          )}
          {property?.access_notes && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
              {property.access_notes}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Schedule</h2>
          {displayAt && (
            <div className="flex items-center gap-2 text-sm text-slate-700 mb-2">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <div>
                <p className="font-semibold">{display.date}</p>
                <p className="text-slate-500">{display.time} · {duration} min</p>
              </div>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Priority</p>
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${job.priority === "urgent" ? "bg-red-100 text-red-700" : job.priority === "high" ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-600"}`}>
              {job.priority}
            </span>
          </div>
        </div>
      </div>

      <PhotosSection jobId={job.id} />
      <AdminPhotoUpload jobId={job.id} />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Update Job</h2>

        <div>
          <label className={labelClass}>Status</label>
          <div className="flex flex-wrap gap-2">
            {statusOptions.map(s => (
              <button key={s.value} onClick={() => setStatus(s.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${status === s.value ? s.color + " ring-2 ring-offset-1 ring-blue-400" : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"}`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Date</label>
            <input type="date" value={schedDate}
              onChange={e => setSchedDate(e.target.value)}
              className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Time</label>
            <input type="time" value={schedTime}
              onChange={e => setSchedTime(e.target.value)}
              className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Duration</label>
            <select value={duration} onChange={e => setDuration(e.target.value)} className={inputClass}>
              <option value="30">30 min</option>
              <option value="60">1 hour</option>
              <option value="90">1.5 hours</option>
              <option value="120">2 hours</option>
              <option value="180">3 hours</option>
              <option value="240">4 hours</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelClass}>Assign Technician</label>
          <select value={techId} onChange={e => setTechId(e.target.value)} className={inputClass}>
            <option value="">— Unassigned —</option>
            {technicians.map((t: any) => (
              <option key={t.id} value={t.id}>{t.users?.full_name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Office Notes</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
            className={inputClass + " resize-none"}
            placeholder="Gate code, access instructions, special notes..." />
        </div>

        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <button onClick={handleSave} disabled={saving}
          className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-all"
          style={{ background: saved ? "#16a34a" : "#1A56E8", opacity: saving ? 0.7 : 1 }}>
          {saving ? "Saving..." : saved ? "✓ Saved!" : "Save Changes"}
        </button>
      </div>
    </div>
  )
}