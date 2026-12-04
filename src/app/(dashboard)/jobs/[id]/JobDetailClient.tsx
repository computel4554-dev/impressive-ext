"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, MapPin, Phone, Clock } from "lucide-react"
import { PhotosSection } from "./PhotosSection"
import { AdminPhotoUpload } from "./AdminPhotoUpload"
import { MaterialsSection } from "./MaterialsSection"
import { DeleteJobButton } from "./DeleteJobButton"
import { fumigationSlot, fumigationCost } from "@/lib/fumigation"

const serviceTypes = [
  { value: "pest_control",        label: "Pest Control",        color: "#2563EB" },
  { value: "termite_inspection",  label: "Termite Inspection",  color: "#16A34A" },
  { value: "wood_repair",         label: "Wood Repair",         color: "#EA580C" },
  { value: "respray",             label: "Respray",             color: "#7C3AED" },
  { value: "roaches",             label: "Roaches",             color: "#0891B2" },
  { value: "bees",                label: "Bees",                color: "#CA8A04" },
  { value: "complaint",           label: "Complaint",           color: "#DC2626" },
  { value: "property_management", label: "Property Management", color: "#6B7280" },
  { value: "rodents",             label: "Rodents",             color: "#92400E" },
  { value: "flea_treatment",      label: "Flea Treatment",      color: "#BE185D" },
  { value: "rodent_inspection",   label: "Rodent Inspection",   color: "#78350F" },
  { value: "rodent_exclusion",    label: "Rodent Exclusion",    color: "#A16207" },
  { value: "wasp_removal",        label: "Wasp Removal",        color: "#F59E0B" },
  { value: "bedbug_treatment",    label: "Bedbug Treatment",    color: "#1D4ED8" },
  { value: "bedbug_inspection",   label: "Bedbug Inspection",   color: "#7E22CE" },
  { value: "mosquito_control",    label: "Mosquito Control",    color: "#0D9488" },
  { value: "ant_elimination",     label: "Ant Elimination",     color: "#B91C1C" },
  { value: "fumigation",          label: "Fumigation",          color: "#475569" },
  { value: "crew_work",           label: "Crew Work Real Estate",           color: "#1E3A5F" },
  { value: "local_treatment",     label: "Local Treatment",     color: "#166534" },
  { value: "sign_off_wood",       label: "Sign off Wood",       color: "#C2410C" },
  { value: "fume_bags_drop_off",  label: "Fume Bags Drop Off",  color: "#854D0E" },
  { value: "spiders",             label: "Spiders",             color: "#4A1942" },
  { value: "rodent_follow_up",  label: "Rodent Follow Up",   color: "#78350F" },
  { value: "under_contract_pm", label: "Under Contract PM",  color: "#0F766E" },
  { value: "day_off",        label: "Day Off",         color: "#6B7280" },
  { value: "service_call",   label: "Service Call",    color: "#0369A1" },
  { value: "limited_termite_inspection", label: "Limited Termite Inspection",  color: "#059669" },
  { value: "soil_treatment", label: "Soil Treatment",  color: "#16A34A" },
  { value: "call_termites",  label: "Call Termites",   color: "#92400E" },
  { value: "tick_treatment", label: "Tick Treatment",  color: "#7C3AED" },
  { value: "personal_reminder", label: "Personal Reminder", color: "#4F46E5" },
  { value: "personal_day",      label: "Personal Day",      color: "#DB2777" },
  { value: "birthday_reminder", label: "Birthday Reminder", color: "#D97706" },
  { value: "second_opinion_termite_estimate", label: "Second Opinion Termite Estimate", color: "#E11D48" },
  { value: "under_warranty_service_call", label: "Under Warranty Service Call", color: "#0891B2" },
  { value: "rodents_3", label: "Rodents 3", color: "#EA580C" },
  { value: "rodents_cleaning_sanitizing", label: "Rodents Cleaning/Sanitizing", color: "#0D9488" },
  { value: "subterranean_local_treatment", label: "Subterranean Local Treatment", color: "#E11D48" },
  { value: "subterranean_full_subarea_treatment", label: "Subterranean Full Subarea Treatment", color: "#059669" },
  { value: "rodent_bait_stations", label: "Rodent Bait Stations", color: "#EA580C" },
  { value: "ornamental_pest", label: "Ornamental Pest", color: "#4F46E5" },
  { value: "snap_traps", label: "Snap Traps", color: "#EA580C" },
  { value: "tenting_preparing_details", label: "Tenting Preparing Details", color: "#C026D3" },
  { value: "quote_over_the_phone", label: "Quote Over the Phone", color: "#0EA5E9" }, // PATCH:services-crew-quote-v1
]

const realEstateSubtypes = [
  { value: "seller",                 label: "Seller" },
  { value: "buyer",                  label: "Buyer" },
  { value: "agent",                  label: "Agent" },
  { value: "transaction_coordinator",label: "Transaction Coordinator" },
]

const statusOptions = [
  { value: "pending",           label: "Pending",           color: "bg-yellow-100 text-yellow-800 border-yellow-300" },
  { value: "scheduled",         label: "Scheduled",         color: "bg-blue-100 text-blue-800 border-blue-300" },
  { value: "in_progress",       label: "In Progress",       color: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  { value: "completed",         label: "Completed",         color: "bg-green-100 text-green-800 border-green-300" },
  { value: "cancelled",         label: "Cancelled",         color: "bg-red-100 text-red-800 border-red-300" },
  { value: "needs_followup",    label: "Needs Follow-up",   color: "bg-orange-100 text-orange-800 border-orange-300" },
  { value: "rescheduled",       label: "Rescheduled",       color: "bg-purple-100 text-purple-800 border-purple-300" },
  { value: "customer_no_show",  label: "Customer No Show",  color: "bg-rose-100 text-rose-800 border-rose-300" },
  { value: "on_hold",           label: "On Hold",           color: "bg-amber-100 text-amber-800 border-amber-300" },
]

function getLocalDate(isoString: string) {
  if (!isoString) return ""
  const d = new Date(isoString)
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0")
}

function getLocalTime(isoString: string) {
  if (!isoString) return ""
  const d = new Date(isoString)
  return String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0")
}

function formatDisplay(isoString: string) {
  if (!isoString) return { date: "", time: "" }
  const d = new Date(isoString)
  return {
    date: d.toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric", timeZone:"America/Los_Angeles" }),
    time: d.toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit", timeZone:"America/Los_Angeles" }),
  }
}

export default function JobDetailClient({ job, technicians, properties = [] }: { job: any, technicians: any[], properties?: any[] }) {
  const router = useRouter()
  const [status, setStatus] = useState(job.status)
  const [techId, setTechId] = useState(job.technicians?.id || "")
  const [notes, setNotes] = useState(job.office_notes || "")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")
  const [duration, setDuration] = useState(String(job.estimated_duration_min || 60))
  const [selectedServices, setSelectedServices] = useState<string[]>(
    job.service_types?.length > 0 ? job.service_types : [job.service_type || "pest_control"]
  )
  const [schedDate, setSchedDate] = useState("")
  const [schedTime, setSchedTime] = useState("")
  const [displayAt, setDisplayAt] = useState(job.scheduled_at)
  const [amountToCollect, setAmountToCollect] = useState(String(job.amount_to_collect ?? ""))
  const [propertyId, setPropertyId] = useState(job.property_id || "")
  const [serviceSubtype, setServiceSubtype] = useState(job.service_subtype || "seller")
  const [tentSize, setTentSize] = useState(job.tent_size_cuft ? String(job.tent_size_cuft) : "")
  const [holdReason, setHoldReason] = useState(job.hold_reason || "")
  const [subAmount, setSubAmount] = useState(job.sub_amount != null ? String(job.sub_amount) : "")

  useEffect(() => {
    if (job.scheduled_at) {
      setSchedDate(getLocalDate(job.scheduled_at))
      setSchedTime(getLocalTime(job.scheduled_at))
    }
  }, [job.scheduled_at])

  function toggleService(value: string) {
    setSelectedServices(prev => {
      if (prev.includes(value)) {
        if (prev.length === 1) return prev
        return prev.filter(s => s !== value)
      }
      return [...prev, value]
    })
  }

  const currentStatus = statusOptions.find(s => s.value === status)
  const selectedTech = technicians.find((t: any) => t.id === techId)
  const isSub = !!selectedTech?.is_subcontractor
  const showSubtype = selectedServices.includes("real_estate")
  const customer = job.customers as any
  const property = job.customer_properties as any
  const display = formatDisplay(displayAt)

  function applyFumigationSlot(dateStr: string) {
    const slot = fumigationSlot(dateStr)
    if (!slot) return
    setSchedTime(slot.time)
    setDuration(slot.duration)
  }

  async function handleSave() {
    setSaving(true)
    setError("")
    try {
      let scheduledAt = job.scheduled_at
      if (schedDate && schedTime) {
        scheduledAt = new Date(schedDate + "T" + schedTime + ":00").toISOString()
      }
      const res = await fetch("/api/jobs/" + job.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          technician_id: techId || null,
          office_notes: notes,
          scheduled_at: scheduledAt,
          estimated_duration_min: parseInt(duration),
          service_type: selectedServices[0],
          service_types: selectedServices,
          service_subtype: showSubtype ? serviceSubtype : null,
          amount_to_collect: amountToCollect ? parseFloat(amountToCollect) : null,
          tent_size_cuft: (selectedServices.includes("tenting_preparing_details") || selectedServices.includes("fumigation")) && tentSize ? parseInt(tentSize) : null,
          hold_reason: status === "on_hold" ? holdReason : null,
          ...(isSub ? { sub_amount: subAmount ? parseFloat(subAmount) : null } : {}),
          ...(propertyId !== (job.property_id || "") ? { property_id: propertyId || null } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setDisplayAt(scheduledAt)
      if (propertyId !== (job.property_id || "")) router.refresh()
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
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900">{job.job_number}</h1>
            <span className={"px-2.5 py-1 rounded-full text-xs font-semibold border " + (currentStatus?.color || "bg-slate-100 text-slate-600")}>
              {currentStatus?.label || status}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {selectedServices.map(sv => {
              const s = serviceTypes.find(x => x.value === sv)
              return s ? (
                <span key={sv} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold text-white"
                  style={{ background: s.color }}>
                  {s.label}
                </span>
              ) : null
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Customer</h2>
          <p className="font-bold text-slate-900 text-lg">{customer?.name}</p>
          {customer?.phone_primary && (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              <a href={"tel:" + customer.phone_primary} className="hover:text-blue-600">{customer.phone_primary}</a>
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
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <div>
                <p className="font-semibold">{display.date}</p>
                <p className="text-slate-500">{display.time} · {duration} min</p>
              </div>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Priority</p>
            <span className={"px-2.5 py-1 rounded-full text-xs font-semibold " + (job.priority === "urgent" ? "bg-red-100 text-red-700" : job.priority === "high" ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-600")}>
              {job.priority}
            </span>
          </div>
        </div>
      </div>

      <PhotosSection jobId={job.id} />
      <AdminPhotoUpload jobId={job.id} />
      
      <MaterialsSection jobId={job.id} />
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Update Job</h2>

        <div>
          <label className={labelClass}>Status</label>
          <div className="flex flex-wrap gap-2">
            {statusOptions.map(s => (
              <button key={s.value} onClick={() => setStatus(s.value)}
                className={"px-3 py-1.5 rounded-full text-xs font-semibold border transition-all " + (status === s.value ? s.color + " ring-2 ring-offset-1 ring-blue-400" : "bg-white text-slate-500 border-slate-200 hover:border-slate-300")}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={labelClass}>
            Service Type — Select one or more
            {selectedServices.length > 1 && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-bold text-white" style={{ background: "#1A56E8" }}>
                {selectedServices.length} selected
              </span>
            )}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {serviceTypes.filter(v => v.value !== "snap_traps" || selectedServices.includes("snap_traps")).map(s => {
              const isSelected = selectedServices.includes(s.value)
              return (
                <button key={s.value} type="button" onClick={() => toggleService(s.value)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-all"
                  style={{
                    borderColor: isSelected ? s.color : "#e2e8f0",
                    borderWidth: isSelected ? "2px" : "1px",
                    background: isSelected ? s.color + "20" : "white",
                  }}>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0 flex items-center justify-center"
                    style={{ background: isSelected ? s.color : "#e2e8f0" }}>
                    {isSelected && <span className="text-white leading-none" style={{ fontSize: 8 }}>✓</span>}
                  </span>
                  <span className="text-xs text-slate-700 leading-tight">{s.label}</span>
                </button>
              )
            })}
          </div>
          {selectedServices.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedServices.map(sv => {
                const s = serviceTypes.find(x => x.value === sv)
                return s ? (
                  <span key={sv} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold text-white"
                    style={{ background: s.color }}>
                    {s.label}
                    <button type="button" onClick={() => toggleService(sv)} className="ml-0.5 opacity-70 hover:opacity-100">×</button>
                  </span>
                ) : null
              })}
            </div>
          )}
        </div>

        {showSubtype && (
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">
            <label className={labelClass}>Real Estate — Client Type</label>
            <div className="grid grid-cols-2 gap-2">
              {realEstateSubtypes.map(st => (
                <button key={st.value} type="button"
                  onClick={() => setServiceSubtype(st.value)}
                  className={"px-3 py-2 rounded-lg border text-sm font-semibold transition-all " +
                    (serviceSubtype === st.value
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-white text-slate-600 border-slate-200 hover:border-sky-300")}>
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Date</label>
            <input type="date" value={schedDate} onChange={e => { setSchedDate(e.target.value); if (selectedServices.includes("fumigation")) applyFumigationSlot(e.target.value) }} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Time</label>
            <input type="time" value={schedTime} onChange={e => setSchedTime(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Duration</label>
            <select value={duration} onChange={e => setDuration(e.target.value)} className={inputClass}>
              <option value="30">30 min</option>
              <option value="60">1 hour</option>
              <option value="90">1.5 hours</option>
              <option value="120">2 hours</option>
              <option value="150">2.5 hours</option>
              <option value="180">3 hours</option>
              <option value="210">3.5 hours</option>
              <option value="240">4 hours</option>
              <option value="480">1 day</option>
              <option value="960">2 days</option>
              <option value="1200">2.5 days</option>{/* PATCH:fumigation-rules-v2 */}
              <option value="1440">3 days</option>
              <option value="1680">3.5 days</option>
              <option value="1920">4 days</option>
              <option value="2400">5 days</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelClass}>Service Address</label>
          <select value={propertyId} onChange={e => setPropertyId(e.target.value)} className={inputClass}>
            <option value="">— No address —</option>
            {propertyId && !properties.some((p: any) => p.id === propertyId) && (
              <option value={propertyId}>
                {(job.customer_properties?.address || "Current address") + " (current)"}
              </option>
            )}
            {properties.map((p: any) => (
              <option key={p.id} value={p.id}>
                {[p.address, p.city, p.state].filter(Boolean).join(", ")}
              </option>
            ))}
          </select>
          {customer?.id && (
            <a href={"/customers/" + customer.id} target="_blank" rel="noreferrer"
              className="inline-block mt-1.5 text-xs text-blue-600 hover:underline">
              Need a new address? Add it in the customer page
            </a>
          )}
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
          <label className={labelClass}>
            Amount to Collect ($)
            {job.amount_collected && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-green-600 normal-case tracking-normal">
                ✓ Collected on site
              </span>
            )}
          </label>
          <div className="relative max-w-xs">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">$</span>
            <input type="number" step="0.01" min="0" value={amountToCollect}
              onChange={e => setAmountToCollect(e.target.value)}
              className="w-full pl-7 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              placeholder="0.00" />
          </div>
          {(job.payment_method || job.amount_paid != null || job.paid_at) && (
            <p className="mt-1.5 text-xs text-green-700">
              Paid {job.amount_paid != null ? "$" + Number(job.amount_paid).toFixed(2) : ""}
              {job.payment_method ? " via " + String(job.payment_method).replace(/_/g, " ") : ""}
              {job.paid_at ? " on " + new Date(job.paid_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" }) : ""}
            </p>
          )}
          {job.collection_note && (
            <div className="mt-2 max-w-md whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {job.collection_note}
            </div>
          )}
        </div>

        {(selectedServices.includes("tenting_preparing_details") || selectedServices.includes("fumigation")) && (
          <div className="bg-fuchsia-50 border border-fuchsia-200 rounded-xl p-4">
            <label className={labelClass}>Tent Size (M = 1,000 cu ft)</label>
            <div className="relative max-w-xs">
              <input type="number" min="0" step="1" value={tentSize}
                onChange={e => setTentSize(e.target.value)}
                className={inputClass + " pr-14"} placeholder="e.g. 18500" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">cu ft</span>
            </div>
          </div>
        )}

        {selectedServices.includes("fumigation") && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-600 space-y-2">
            <p><span className="font-semibold text-slate-700">Fumigation schedule:</span> Mon-Thu 9:30 AM (2.5 h) - Fri-Sat 8:30 AM (3.5 h). Always finished by 12:00 PM so gas and utilities can be restored.</p>
            {schedDate && new Date(schedDate + "T12:00:00Z").getUTCDay() === 0 && (
              <p className="text-red-600 font-semibold">Sunday is not a work day. Pick another date.</p>
            )}
            <button type="button" onClick={() => applyFumigationSlot(schedDate)}
              className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-semibold">
              Apply fumigation time
            </button>
          </div>
        )}

{status === "on_hold" && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <label className={labelClass}>Why is this job on hold?</label>
            <input type="text" value={holdReason} maxLength={500}
              onChange={e => setHoldReason(e.target.value)}
              className={inputClass} placeholder="Waiting for escrow, customer asked to wait, permit..." />
          </div>
        )}

        {isSub && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <label className={labelClass}>
              Amount owed to {selectedTech?.users?.full_name || "sub contractor"} ($)
              {job.sub_paid_at && (
                <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-green-600 normal-case tracking-normal">
                  Paid {new Date(job.sub_paid_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" })}
                </span>
              )}
            </label>
            <div className="relative max-w-xs">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">$</span>
              <input type="number" step="0.01" min="0" value={subAmount}
                onChange={e => setSubAmount(e.target.value)}
                className="w-full pl-7 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                placeholder="0.00" />
            </div>
            <p className="text-xs text-slate-500 mt-1">Shows up in Sub Payables once the job is completed.</p>
            {selectedServices.includes("fumigation") && Number(tentSize) > 0 && (() => {
              const c = fumigationCost(Number(tentSize))
              return (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>Fumigation rate: <b>${c.amount.toLocaleString("en-US")}</b> ({c.label})</span>
                  <button type="button" onClick={() => setSubAmount(String(c.amount))}
                    className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold">Use this amount</button>
                </div>
              )
            })()}
            {job.sub_paid_note && <p className="text-xs text-slate-500 mt-1">{job.sub_paid_note}</p>}
          </div>
        )}

        {job.technician_notes && (
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">
            <label className={labelClass}>Technician Notes</label>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{job.technician_notes}</p>
          </div>
        )}

        <div>
          <label className={labelClass}>Office Notes</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
            className={inputClass + " resize-none"}
            placeholder="Gate code, access instructions, special notes..." />
        </div>

        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
        )}

        <button onClick={handleSave} disabled={saving}
          className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-all"
          style={{ background: saved ? "#16a34a" : "#1A56E8", opacity: saving ? 0.7 : 1 }}>
          {saving ? "Saving..." : saved ? "✓ Saved!" : "Save Changes"}
        </button>
     {status === "cancelled" && (
    <DeleteJobButton jobId={job.id} jobNumber={job.job_number} />
     )}

      </div>
    </div>
  )
}
