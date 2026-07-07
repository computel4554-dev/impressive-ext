"use client"
import { useState } from "react"
import { MapPin, Phone, CheckCircle2, ChevronDown, ChevronUp, Camera } from "lucide-react"
import { PhotoUpload } from "./PhotoUpload"

const statusColor: Record<string,string> = {
  scheduled:   "bg-blue-100 text-blue-700",
  in_progress: "bg-indigo-100 text-indigo-700",
  completed:   "bg-green-100 text-green-700",
  pending:     "bg-yellow-100 text-yellow-700",
}

const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents",
}

export default function MyJobsClient({ jobs, technicianId, userName }: {
  jobs: any[], technicianId: string, userName: string
}) {
  const [expandedJob, setExpandedJob] = useState<string | null>(null)
  const [updating, setUpdating] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string,string>>({})
  const [saved, setSaved] = useState<string | null>(null)
  const [jobStatuses, setJobStatuses] = useState<Record<string,string>>({})

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })

  const todayJobs = jobs.filter(j => {
    const d = new Date(j.scheduled_at)
    const t = new Date()
    return d.getDate() === t.getDate() && d.getMonth() === t.getMonth()
  })

  const upcomingJobs = jobs.filter(j => {
    const d = new Date(j.scheduled_at)
    const t = new Date()
    return d > t && (d.getDate() !== t.getDate() || d.getMonth() !== t.getMonth())
  })

  const pastJobs = jobs.filter(j => {
    const d = new Date(j.scheduled_at)
    const t = new Date()
    t.setHours(0,0,0,0)
    return d < t
  })

  async function updateStatus(jobId: string, status: string) {
    setUpdating(jobId)
    try {
      const body: any = { status }
      if (notes[jobId]) body.technician_notes = notes[jobId]
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error("Failed to update")
      setJobStatuses(prev => ({ ...prev, [jobId]: status }))
      setSaved(jobId)
      setTimeout(() => setSaved(null), 2000)
      setExpandedJob(null)
    } finally {
      setUpdating(null)
    }
  }

  function JobCard({ job }: { job: any }) {
    const currentStatus = jobStatuses[job.id] || job.status
    const expanded = expandedJob === job.id
    const customer = job.customers as any
    const property = job.customer_properties as any
    const isCompleted = currentStatus === "completed"
    const time = job.scheduled_at
      ? new Date(job.scheduled_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : "—"

    return (
      <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${isCompleted ? "opacity-60" : ""} ${currentStatus === "in_progress" ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200"}`}>
        <div className="p-4">
          <div className="flex items-start gap-3">
            <div className="text-center bg-slate-900 rounded-xl px-3 py-2 shrink-0">
              <p className="text-xs text-white/50 font-mono">{time}</p>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="font-bold text-slate-900 text-lg leading-tight">{customer?.name}</p>
                {isCompleted && <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />}
              </div>
              <p className="text-sm text-slate-500">{serviceLabels[job.service_type] || job.service_type}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusColor[currentStatus] || "bg-slate-100 text-slate-500"}`}>
                  {currentStatus?.replace(/_/g, " ")}
                </span>
                {saved === job.id && (
                  <span className="text-xs text-green-600 font-semibold">✓ Saved!</span>
                )}
              </div>
            </div>
            <button onClick={() => setExpandedJob(expanded ? null : job.id)}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 shrink-0">
              {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
            </button>
          </div>

          {property?.address && (
            <div className="flex items-center gap-2 mt-3 bg-slate-50 rounded-lg px-3 py-2">
              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <p className="text-sm text-slate-600 truncate">{property.address}, {property.city}</p>
              <a href={`https://maps.google.com/?q=${encodeURIComponent((property.address || "") + " " + (property.city || "") + " " + (property.state || ""))}`}
                target="_blank" rel="noopener noreferrer"
                className="ml-auto text-xs font-semibold text-blue-600 shrink-0">
                Navigate →
              </a>
            </div>
          )}

          {property?.access_notes && (
            <div className="mt-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
              🔑 {property.access_notes}
            </div>
          )}
        </div>

        {expanded && !isCompleted && (
          <div className="border-t border-slate-100 p-4 space-y-4">
            {customer?.phone_primary && (
              <a href={`tel:${customer.phone_primary}`}
                className="flex items-center gap-2 text-sm text-blue-600 font-medium">
                <Phone className="h-4 w-4" />
                Call {customer.phone_primary}
              </a>
            )}

            {job.office_notes && (
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                <p className="text-xs font-semibold text-blue-700 mb-1">Office Notes</p>
                <p className="text-sm text-blue-800">{job.office_notes}</p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                Photos
              </label>
              <PhotoUpload jobId={job.id} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                Your Notes
              </label>
              <textarea
                value={notes[job.id] || ""}
                onChange={e => setNotes(prev => ({ ...prev, [job.id]: e.target.value }))}
                rows={3}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="What did you find? What did you treat?" />
            </div>

            <div className="flex gap-2">
              {(currentStatus === "scheduled" || currentStatus === "pending") && (
                <button
                  onClick={() => updateStatus(job.id, "in_progress")}
                  disabled={updating === job.id}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: "#1A56E8", opacity: updating === job.id ? 0.7 : 1 }}>
                  {updating === job.id ? "Updating..." : "📍 Check In — Start Job"}
                </button>
              )}
              {currentStatus === "in_progress" && (
                <button
                  onClick={() => updateStatus(job.id, "completed")}
                  disabled={updating === job.id}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: "#16a34a", opacity: updating === job.id ? 0.7 : 1 }}>
                  {updating === job.id ? "Saving..." : "✅ Mark as Complete"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="p-4 space-y-5 max-w-lg mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Jobs</h1>
        <p className="text-sm text-slate-500 mt-0.5">{today}</p>
      </div>

      {todayJobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">
            Today — {todayJobs.length} job{todayJobs.length !== 1 ? "s" : ""}
          </h2>
          {todayJobs.map(job => <JobCard key={job.id} job={job} />)}
        </div>
      )}

      {upcomingJobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Upcoming</h2>
          {upcomingJobs.map(job => <JobCard key={job.id} job={job} />)}
        </div>
      )}

      {pastJobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Recent</h2>
          {pastJobs.map(job => <JobCard key={job.id} job={job} />)}
        </div>
      )}

      {jobs.length === 0 && (
        <div className="text-center py-16 text-slate-400">
          <CheckCircle2 className="h-12 w-12 mx-auto mb-3 opacity-20" />
          <p className="font-medium">No jobs assigned</p>
          <p className="text-sm mt-1">Check back later</p>
        </div>
      )}
    </div>
  )
}