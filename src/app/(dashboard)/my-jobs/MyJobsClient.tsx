"use client"
import { useState, useCallback } from "react"
import { MapPin, Phone, CheckCircle2, ChevronDown, ChevronUp, Search, DollarSign } from "lucide-react"
import { PhotoUpload } from "./PhotoUpload"
import Link from "next/link"
import { MaterialsSection } from "../jobs/[id]/MaterialsSection"
const statusColor: Record<string,string> = {
  scheduled:   "bg-blue-100 text-blue-700",
  in_progress: "bg-indigo-100 text-indigo-700",
  completed:   "bg-green-100 text-green-700",
  pending:     "bg-yellow-100 text-yellow-700",
  rescheduled: "bg-purple-100 text-purple-700",
  customer_no_show: "bg-rose-100 text-rose-700",
  on_hold: "bg-amber-100 text-amber-800",
}

const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents", flea_treatment: "Flea Treatment", rodent_inspection: "Rodent Inspection",
  rodent_exclusion: "Rodent Exclusion", wasp_removal: "Wasp Removal",
  bedbug_treatment: "Bedbug Treatment", bedbug_inspection: "Bedbug Inspection",
  mosquito_control: "Mosquito Control", ant_elimination: "Ant Elimination",
  fumigation: "Fumigation", crew_work: "Crew Work Real Estate", quote_over_the_phone: "Quote Over the Phone", /* PATCH:services-crew-quote-v1 */ local_treatment: "Local Treatment",
  sign_off_wood: "Sign off on Wood Repairs", fume_bags_drop_off: "Fume Bags Drop Off",
  alonso_personal_day: "Alonso Personal Day", spiders: "Spiders",
  rodent_follow_up: "Rodent Follow Up", under_contract_pm: "Under Contract PM",
  real_estate: "Real Estate", day_off: "Day Off", service_call: "Service Call",
  limited_termite_inspection: "Limited Termite Inspection", soil_treatment: "Soil Treatment",
  call_termites: "Call Termites", tick_treatment: "Tick Treatment",
  personal_reminder: "Personal Reminder", personal_day: "Personal Day", birthday_reminder: "Birthday Reminder",
  second_opinion_termite_estimate: "Second Opinion Termite Estimate",
  under_warranty_service_call: "Under Warranty Service Call",
  rodents_3: "Rodents 3",
  rodents_cleaning_sanitizing: "Rodents Cleaning/Sanitizing",
  subterranean_local_treatment: "Subterranean Local Treatment",
  subterranean_full_subarea_treatment: "Subterranean Full Subarea Treatment",
  rodent_bait_stations: "Rodent Bait Stations",
  ornamental_pest: "Ornamental Pest",
  snap_traps: "Snap Traps",
  tenting_preparing_details: "Tenting Preparing Details",
}


const PAY_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "zelle", label: "Zelle" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
]

interface JobCardProps {
  job: any
  currentStatus: string
  expanded: boolean
  note: string
  saving: boolean
  saved: boolean
  collected: boolean
  notified: boolean
  userName: string
  onToggle: () => void
  onNoteChange: (val: string) => void
  onCheckIn: () => void
  onComplete: () => void
  onToggleCollected: (payment?: { payment_method: string; amount_paid: number }) => void
  onNotifyOffice: () => void
}

function JobCard({
  job, currentStatus, expanded, note, saving, saved, collected, notified, userName,
  onToggle, onNoteChange, onCheckIn, onComplete, onToggleCollected, onNotifyOffice
}: JobCardProps) {
  const customer = job.customers as any
  const property = job.customer_properties as any
  const isCompleted = currentStatus === "completed"
  const hasAmount = job.amount_to_collect && Number(job.amount_to_collect) > 0
  const [materialsDone, setMaterialsDone] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payMethod, setPayMethod] = useState("")
  const [payAmount, setPayAmount] = useState(String(job.amount_to_collect ?? ""))
  const scheduledDate = job.scheduled_at ? new Date(job.scheduled_at) : null
  const time = scheduledDate
    ? scheduledDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" })
    : "—"
  const dateLabel = scheduledDate
    ? scheduledDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/Los_Angeles" })
    : ""

  return (
    <div className={"bg-white rounded-2xl border shadow-sm overflow-hidden transition-all " + (isCompleted ? "opacity-70" : "") + (currentStatus === "in_progress" ? " border-blue-400 ring-2 ring-blue-100" : " border-slate-200")}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="text-center bg-slate-900 rounded-xl px-3 py-2 shrink-0">
            <p className="text-xs text-white/50 font-mono">{dateLabel}</p>
            <p className="text-xs text-white font-mono font-bold">{time}</p>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <p className="font-bold text-slate-900 text-lg leading-tight">{customer?.name}</p>
              {isCompleted && <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />}
            </div>
            <p className="text-sm text-slate-500">{(job.service_types?.length ? job.service_types : [job.service_type]).map((s: string) => serviceLabels[s] || s).join(", ")}</p>
            {job.tent_size_cuft ? <p className="text-xs font-semibold text-fuchsia-700 mt-0.5">Tent size: {Number(job.tent_size_cuft) < 1000 ? job.tent_size_cuft + " M (" + (Number(job.tent_size_cuft) * 1000).toLocaleString("en-US") + " cu ft)" : Number(job.tent_size_cuft).toLocaleString("en-US") + " cu ft"}{/* PATCH:fumigation-rules-v2 */}</p> : null}
            {currentStatus === "on_hold" && job.hold_reason ? <p className="text-xs font-semibold text-amber-700 mt-0.5">On hold: {job.hold_reason}</p> : null}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className={"px-2.5 py-1 rounded-full text-xs font-semibold " + (statusColor[currentStatus] || "bg-slate-100 text-slate-500")}>
                {currentStatus?.replace(/_/g, " ")}
              </span>
              {saved && <span className="text-xs text-green-600 font-semibold">✓ Saved!</span>}
              {hasAmount && (
                <span className={"px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 " + (collected ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700")}>
                  <DollarSign className="h-3 w-3" />
                  {collected ? "Collected" : `Collect $${Number(job.amount_to_collect).toFixed(2)}`}
                </span>
              )}
            </div>
          </div>
          <button onClick={onToggle}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 shrink-0">
            {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
          </button>
        </div>

        {property?.address && (
          <div className="flex items-center gap-2 mt-3 bg-slate-50 rounded-lg px-3 py-2">
            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <p className="text-sm text-slate-600 truncate">{property.address}, {property.city}</p>
            {!isCompleted && (
              <a href={"https://maps.google.com/?q=" + encodeURIComponent((property.address || "") + " " + (property.city || "") + " " + (property.state || ""))}
                target="_blank" rel="noopener noreferrer"
                className="ml-auto text-xs font-semibold text-blue-600 shrink-0">
                Navigate →
              </a>
            )}
          </div>
        )}

        {property?.access_notes && !isCompleted && (
          <div className="mt-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
            🔑 {property.access_notes}
          </div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-slate-100 p-4 space-y-4">
          {isCompleted && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-500">
              This job is marked complete. You can still update your notes and add photos/videos below.
            </div>
          )}

          {customer?.phone_primary && (
            <a href={"tel:" + customer.phone_primary}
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

          {/* Payment section */}
          {hasAmount && (
            <div className={"rounded-xl border p-3 " + (collected ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200")}>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className={"text-xs font-bold uppercase tracking-wide mb-0.5 " + (collected ? "text-green-700" : "text-amber-700")}>
                    Amount to Collect
                  </p>
                  <p className={"text-2xl font-bold " + (collected ? "text-green-700" : "text-amber-700")}>
                    ${Number(job.amount_to_collect).toFixed(2)}
                  </p>
                </div>
                <button onClick={() => (collected ? onToggleCollected() : setPayOpen(true))}
                  className={"px-4 py-2 rounded-xl text-sm font-bold text-white " + (collected ? "bg-green-600" : "bg-amber-500")}>
                  {collected ? "✓ Collected" : "Mark Collected"}
                </button>
              </div>
              {payOpen && !collected && (
                <div className="mb-2 rounded-lg border border-amber-300 bg-white p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-600">How was it paid?</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PAY_METHODS.map(m => (
                      <button key={m.value} type="button" onClick={() => setPayMethod(m.value)}
                        className={"px-3 py-1.5 rounded-full text-xs font-semibold border " + (payMethod === m.value ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-600 border-slate-200")}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Amount received ($)</label>
                    <input type="number" step="0.01" min="0" value={payAmount} onChange={e => setPayAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setPayOpen(false)}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600">
                      Cancel
                    </button>
                    <button type="button" disabled={!payMethod || payAmount === "" || isNaN(Number(payAmount)) || Number(payAmount) < 0}
                      onClick={() => { onToggleCollected({ payment_method: payMethod, amount_paid: Number(payAmount) }); setPayOpen(false) }}
                      className="flex-1 py-2 rounded-lg text-xs font-bold text-white bg-green-600 disabled:opacity-50">
                      Confirm collected
                    </button>
                  </div>
                </div>
              )}
              {!collected && (
                <button onClick={onNotifyOffice} disabled={notified}
                  className={"w-full py-2 rounded-lg text-xs font-semibold border transition-colors " + (notified ? "bg-slate-100 text-slate-400 border-slate-200" : "text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100")}>
                  {notified ? "✓ Office Notified" : "📱 Notify Office — Payment Not Collected"}
                </button>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Photos</label>
            <PhotoUpload jobId={job.id} />
          </div>
          
          {(currentStatus === "in_progress" || isCompleted) && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                Materials {currentStatus === "in_progress" && <span className="text-red-500">*</span>}
              </label>
              <MaterialsSection jobId={job.id} onStatusChange={setMaterialsDone} />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Your Notes</label>
            <textarea value={note} onChange={e => onNoteChange(e.target.value)} rows={3}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="What did you find? What did you treat?" />
          </div>

          <div className="flex gap-2">
            {(currentStatus === "scheduled" || currentStatus === "pending" || currentStatus === "rescheduled") && (
              <button onClick={onCheckIn} disabled={saving}
                className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                style={{ background: "#1A56E8", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Updating..." : "📍 Check In — Start Job"}
              </button>
            )}
                        {currentStatus === "in_progress" && (
              <div className="flex-1">
                <button onClick={onComplete} disabled={saving || !materialsDone}
                  className="w-full py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: "#16a34a", opacity: (saving || !materialsDone) ? 0.5 : 1 }}>
                  {saving ? "Saving..." : "✅ Mark as Complete"}
                </button>
                {!materialsDone && (
                  <p className="text-xs text-amber-600 font-semibold mt-1.5 text-center">
                    Save the materials used (or &quot;No material used&quot;) to complete this job.
                  </p>
                )}
              </div>
            )}
          </div>

          {isCompleted && (
            <button onClick={onComplete} disabled={saving}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{ background: "#1A56E8", opacity: saving ? 0.7 : 1 }}>
              {saving ? "Saving..." : saved ? "✓ Saved!" : "Save Notes"}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function MyJobsClient({ jobs, technicianId, userName, customerResults, searchQuery }: {
  jobs: any[], technicianId: string, userName: string, customerResults: any[], searchQuery: string
}) {
  const [expandedJob, setExpandedJob] = useState<string | null>(null)
  const [updating, setUpdating] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string,string>>({})
  const [savedJobs, setSavedJobs] = useState<Record<string,boolean>>({})
  const [jobStatuses, setJobStatuses] = useState<Record<string,string>>({})
  const [collectedMap, setCollectedMap] = useState<Record<string,boolean>>({})
  const [notifiedMap, setNotifiedMap] = useState<Record<string,boolean>>({})

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
  const getStatus = (job: any) => jobStatuses[job.id] || job.status
  const isCollected = (job: any) => collectedMap[job.id] ?? job.amount_collected ?? false

  const todayJobs = jobs.filter(j => {
    const d = new Date(j.scheduled_at)
    const t = new Date()
    return d.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles" }) ===
           t.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles" })
  })

  const upcomingJobs = jobs.filter(j => {
    const d = new Date(j.scheduled_at)
    const t = new Date()
    t.setHours(0,0,0,0)
    const tomorrow = new Date(t)
    tomorrow.setDate(t.getDate() + 1)
    return d >= tomorrow && getStatus(j) !== "completed"
  })

  // History: ALL jobs (any status) from the last 15 days, most recent first
  const startOfToday = new Date()
  startOfToday.setHours(0,0,0,0)
  const fifteenDaysAgo = new Date(startOfToday)
  fifteenDaysAgo.setDate(fifteenDaysAgo.getDate() - 15)

  const historyJobs = jobs
    .filter(j => {
      const d = new Date(j.scheduled_at)
      return d < startOfToday && d >= fifteenDaysAgo
    })
    .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())

  const handleNoteChange = useCallback((jobId: string, val: string) => {
    setNotes(prev => ({ ...prev, [jobId]: val }))
  }, [])

  async function updateStatus(jobId: string, status: string) {
    setUpdating(jobId)
    try {
      const body: any = { status }
      if (notes[jobId] !== undefined) body.technician_notes = notes[jobId]
      const res = await fetch("/api/jobs/" + jobId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error("Failed")
      setJobStatuses(prev => ({ ...prev, [jobId]: status }))
      setSavedJobs(prev => ({ ...prev, [jobId]: true }))
      setTimeout(() => setSavedJobs(prev => ({ ...prev, [jobId]: false })), 2000)
    } finally {
      setUpdating(null)
    }
  }

  async function saveNotesOnly(jobId: string) {
    setUpdating(jobId)
    try {
      const res = await fetch("/api/jobs/" + jobId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technician_notes: notes[jobId] || "" }),
      })
      if (!res.ok) throw new Error("Failed")
      setSavedJobs(prev => ({ ...prev, [jobId]: true }))
      setTimeout(() => setSavedJobs(prev => ({ ...prev, [jobId]: false })), 2000)
    } finally {
      setUpdating(null)
    }
  }

  async function toggleCollected(jobId: string, currentCollected: boolean, payment?: { payment_method: string; amount_paid: number }) {
    const newVal = !currentCollected
    setCollectedMap(prev => ({ ...prev, [jobId]: newVal }))
    try {
      const body: any = { amount_collected: newVal }
      if (newVal && payment) {
        body.payment_method = payment.payment_method
        body.amount_paid = payment.amount_paid
        body.paid_at = new Date().toISOString()
      }
      const res = await fetch("/api/jobs/" + jobId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error("Failed")
    } catch (err) {
      console.error("Collect error:", err)
      setCollectedMap(prev => ({ ...prev, [jobId]: currentCollected }))
    }
  }

  async function notifyOffice(jobId: string) {
    setNotifiedMap(prev => ({ ...prev, [jobId]: true }))
    try {
      await fetch("/api/notify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId, technician_name: userName }),
      })
    } catch (err) {
      console.error("Notify error:", err)
    }
  }

  function renderJobs(jobList: any[]) {
    return jobList.map(job => (
      <JobCard
        key={job.id}
        job={job}
        currentStatus={getStatus(job)}
        expanded={expandedJob === job.id}
        note={notes[job.id] !== undefined ? notes[job.id] : (job.technician_notes || "")}
        saving={updating === job.id}
        saved={savedJobs[job.id] || false}
        collected={isCollected(job)}
        notified={notifiedMap[job.id] || false}
        userName={userName}
        onToggle={() => setExpandedJob(expandedJob === job.id ? null : job.id)}
        onNoteChange={(val) => handleNoteChange(job.id, val)}
        onCheckIn={() => updateStatus(job.id, "in_progress")}
        onComplete={() => (getStatus(job) === "completed" ? saveNotesOnly(job.id) : updateStatus(job.id, "completed"))}
        onToggleCollected={(p) => toggleCollected(job.id, isCollected(job), p)}
        onNotifyOffice={() => notifyOffice(job.id)}
      />
    ))
  }

  const completedToday = todayJobs.filter(j => getStatus(j) === "completed")
  const activeToday = todayJobs.filter(j => getStatus(j) !== "completed")

  return (
    <div className="p-4 space-y-5 max-w-lg mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Jobs</h1>
        <p className="text-sm text-slate-500 mt-0.5">{today}</p>
      </div>

      <form method="GET" action="/my-jobs">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input type="text" name="q" defaultValue={searchQuery}
            placeholder="Search your customers by name, phone or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm" />
          {searchQuery && (
            <a href="/my-jobs" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">Clear</a>
          )}
        </div>
      </form>

      {searchQuery && customerResults.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <p className="px-4 py-2 text-xs font-bold text-slate-400 uppercase tracking-wide border-b border-slate-100">Your Customers</p>
          {customerResults.map((c: any) => (
            <Link key={c.id} href={"/customers/" + c.id}
              className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 border-b border-slate-50 last:border-0 transition-colors">
              <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm shrink-0">
                {c.name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-800 text-sm">{c.name}</p>
                <p className="text-xs text-slate-400 truncate">{c.phone_primary}{c.customer_properties?.[0]?.city ? " - " + c.customer_properties[0].city : ""}</p>
              </div>
              <span className="text-xs text-blue-600 font-semibold shrink-0">View →</span>
            </Link>
          ))}
        </div>
      )}

      {searchQuery && customerResults.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center text-slate-400 text-sm">
          No customers found for "{searchQuery}"
        </div>
      )}

      {activeToday.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Today — {activeToday.length} remaining</h2>
          {renderJobs(activeToday)}
        </div>
      )}

      {completedToday.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-green-500 uppercase tracking-wide">✓ Completed today — {completedToday.length}</h2>
          {renderJobs(completedToday)}
        </div>
      )}

      {upcomingJobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Upcoming</h2>
          {renderJobs(upcomingJobs)}
        </div>
      )}

      <div className="space-y-3">
  <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">History — Last 15 Days</h2>
  {historyJobs.length > 0 ? (
    renderJobs(historyJobs)
  ) : (
    <p className="text-sm text-slate-400 py-4 text-center">No jobs in the last 15 days yet.</p>
  )}
</div>

      {jobs.length === 0 && !searchQuery && (
        <div className="text-center py-16 text-slate-400">
          <CheckCircle2 className="h-12 w-12 mx-auto mb-3 opacity-20" />
          <p className="font-medium">No jobs assigned</p>
          <p className="text-sm mt-1">Check back later</p>
        </div>
      )}
    </div>
  )
}
