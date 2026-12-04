"use client"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { fumigationSlot } from "@/lib/fumigation"

const serviceTypes = [
  { value: "pest_control",        label: "Pest Control",          color: "#2563EB" },
  { value: "termite_inspection",  label: "Termite Inspection",    color: "#16A34A" },
  { value: "wood_repair",         label: "Wood Repair",           color: "#EA580C" },
  { value: "respray",             label: "Respray",               color: "#7C3AED" },
  { value: "roaches",             label: "Roaches",               color: "#0891B2" },
  { value: "bees",                label: "Bees",                  color: "#CA8A04" },
  { value: "complaint",           label: "Complaint",             color: "#DC2626" },
  { value: "property_management", label: "Property Management",   color: "#6B7280" },
  { value: "rodents",             label: "Rodents",               color: "#92400E" },
  { value: "flea_treatment",      label: "Flea Treatment",        color: "#BE185D" },
  { value: "rodent_inspection",   label: "Rodent Inspection",     color: "#78350F" },
  { value: "rodent_exclusion",    label: "Rodent Exclusion",      color: "#A16207" },
  { value: "wasp_removal",        label: "Wasp Removal",          color: "#F59E0B" },
  { value: "bedbug_treatment",    label: "Bedbug Treatment",      color: "#1D4ED8" },
  { value: "bedbug_inspection",   label: "Bedbug Inspection",     color: "#7E22CE" },
  { value: "mosquito_control",    label: "Mosquito Control",      color: "#0D9488" },
  { value: "ant_elimination",     label: "Ant Elimination",       color: "#B91C1C" },
  { value: "fumigation",          label: "Fumigation",            color: "#475569" },
  { value: "crew_work",           label: "Crew Work Real Estate",             color: "#1E3A5F" },
  { value: "local_treatment",     label: "Local Treatment",       color: "#166534" },
  { value: "sign_off_wood",       label: "Sign off Wood",         color: "#C2410C" },
  { value: "fume_bags_drop_off",  label: "Fume Bags Drop Off",    color: "#854D0E" },
  { value: "spiders",             label: "Spiders",               color: "#4A1942" },
  { value: "rodent_follow_up",    label: "Rodent Follow Up",      color: "#78350F" },
  { value: "under_contract_pm",   label: "Under Contract PM",     color: "#0F766E" },
  { value: "real_estate",         label: "Real Estate",           color: "#0369A1" },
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
  // snap-traps-removed: ahora es material (Materials Used)
  { value: "tenting_preparing_details", label: "Tenting Preparing Details", color: "#C026D3" },
  { value: "quote_over_the_phone", label: "Quote Over the Phone", color: "#0EA5E9" }, // PATCH:services-crew-quote-v1
]

const realEstateSubtypes = [
  { value: "seller",                 label: "Seller" },
  { value: "buyer",                  label: "Buyer" },
  { value: "agent",                  label: "Agent" },
  { value: "transaction_coordinator",label: "Transaction Coordinator" },
]

export default function NewJobClient({ technicians }: { technicians: any[] }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const [selectedServices, setSelectedServices] = useState<string[]>(["pest_control"])
  const [customerAddresses, setCustomerAddresses] = useState<any[]>([])
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("")
  const [serviceSubtype, setServiceSubtype] = useState("seller")
  const suggestionsRef = useRef<HTMLDivElement>(null)

  const [form, setForm] = useState({
    customer_name: "", address: "", city: "", state: "CA", zip: "", email: "", phone: "",
    scheduled_date: "", scheduled_time: "", duration: "60", priority: "normal",
    office_notes: "", technician_id: "", amount_to_collect: "", tent_size_cuft: "",
  })

  function set(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function toggleService(value: string) {
    setSelectedServices(prev => {
      if (prev.includes(value)) {
        if (prev.length === 1) return prev
        return prev.filter(s => s !== value)
      }
      return [...prev, value]
    })
  }

  function applyFumigationSlot(dateStr: string) {
    const slot = fumigationSlot(dateStr)
    if (!slot) return
    setForm(prev => ({ ...prev, scheduled_time: slot.time, duration: slot.duration }))
  }

  const showSubtype = selectedServices.includes("real_estate")

  useEffect(() => {
    if (form.customer_name.length < 2) { setSuggestions([]); return }
    const timer = setTimeout(async () => {
      const res = await fetch("/api/customers/search?q=" + encodeURIComponent(form.customer_name))
      const data = await res.json()
      setSuggestions(data.customers || [])
      setShowSuggestions(true)
    }, 300)
    return () => clearTimeout(timer)
  }, [form.customer_name])

  async function selectCustomer(customer: any) {
    setSelectedCustomerId(customer.id)
    set("customer_name", customer.name)
    if (customer.phone_primary) set("phone", customer.phone_primary)
    if (customer.email) set("email", customer.email)
    setShowSuggestions(false)
    setSuggestions([])
    const res = await fetch("/api/customers/" + customer.id + "/addresses")
    const data = await res.json()
    const addresses = data.properties || []
    setCustomerAddresses(addresses)
    const primary = addresses.find((a: any) => a.is_primary) || addresses[0]
    if (primary) {
      setSelectedPropertyId(primary.id)
      set("address", primary.address)
      set("city", primary.city || "")
      set("zip", primary.zip || "")
    }
  }

  function handleAddressSelect(propertyId: string) {
    setSelectedPropertyId(propertyId)
    const prop = customerAddresses.find((a: any) => a.id === propertyId)
    if (prop) {
      set("address", prop.address)
      set("city", prop.city || "")
      set("zip", prop.zip || "")
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (selectedServices.length === 0) { setError("Please select at least one service type"); return }
    setLoading(true)
    setError("")
    try {
      let scheduled_at: string | null = null
      if (form.scheduled_date && form.scheduled_time) {
        scheduled_at = new Date(form.scheduled_date + "T" + form.scheduled_time + ":00").toISOString()
      }
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          service_type: selectedServices[0],
          service_types: selectedServices,
          service_subtype: showSubtype ? serviceSubtype : null,
          scheduled_at,
          existing_customer_id: selectedCustomerId,
          existing_property_id: selectedPropertyId || null,
          amount_to_collect: form.amount_to_collect ? parseFloat(form.amount_to_collect) : null,
          amount_collected: false,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Something went wrong")
      router.push("/jobs")
      router.refresh()
    } catch (err: any) {
      setError(err.message)
      setLoading(false)
    }
  }

  const primaryService = serviceTypes.find(s => s.value === selectedServices[0])
  const inputClass = "w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
  const labelClass = "block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide"

  return (
    <div className="p-6 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">New Job</h1>
        <p className="text-sm text-slate-500 mt-0.5">Schedule a new service visit</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-5">

        {/* Customer */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide">Customer</h2>
          <div>
            <label className={labelClass}>Customer Name *</label>
            <div className="relative">
              <input type="text" required value={form.customer_name}
                onChange={e => { set("customer_name", e.target.value); setSelectedCustomerId(null); setCustomerAddresses([]) }}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                className={inputClass} placeholder="Type to search existing customers..." />
              {showSuggestions && suggestions.length > 0 && (
                <div ref={suggestionsRef} className="absolute z-10 w-full bg-white border border-slate-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
                  {suggestions.map((c: any) => (
                    <button key={c.id} type="button" onClick={() => selectCustomer(c)}
                      className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors border-b border-slate-50 last:border-0">
                      <p className="font-semibold text-slate-800 text-sm">{c.name}</p>
                      <p className="text-xs text-slate-400">{c.phone_primary}</p>
                    </button>
                  ))}
                  <button type="button"
                    onClick={() => { setShowSuggestions(false); setSelectedCustomerId(null) }}
                    className="w-full text-left px-4 py-3 text-xs text-blue-600 font-semibold hover:bg-blue-50">
                    + Create new: "{form.customer_name}"
                  </button>
                </div>
              )}
            </div>
            {selectedCustomerId && <p className="text-xs text-green-600 mt-1 font-semibold">✓ Existing customer selected</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Phone</label>
              <input type="tel" value={form.phone} onChange={e => set("phone", e.target.value)}
                className={inputClass} placeholder="(951) 555-0000" />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input type="email" value={form.email} onChange={e => set("email", e.target.value)}
                className={inputClass} placeholder="email@example.com" />
            </div>
          </div>
          {customerAddresses.length > 1 ? (
            <div>
              <label className={labelClass}>Select Address</label>
              <select value={selectedPropertyId} onChange={e => handleAddressSelect(e.target.value)} className={inputClass}>
                {customerAddresses.map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.address}{a.city ? ", " + a.city : ""}{a.is_primary ? " ★" : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className={labelClass}>Address</label>
                <input type="text" value={form.address} onChange={e => set("address", e.target.value)}
                  className={inputClass} placeholder="123 Main St" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>City</label>
                  <input type="text" value={form.city} onChange={e => set("city", e.target.value)}
                    className={inputClass} placeholder="Ontario" />
                </div>
                <div>
                  <label className={labelClass}>State</label>
                  <input type="text" value={form.state} onChange={e => set("state", e.target.value)}
                    className={inputClass} placeholder="CA" />
                </div>
                <div>
                  <label className={labelClass}>ZIP</label>
                  <input type="text" value={form.zip} onChange={e => set("zip", e.target.value)}
                    className={inputClass} placeholder="91762" />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Service */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide">Service</h2>
          <div>
            <label className={labelClass}>
              Service Type * — Select one or more
              {selectedServices.length > 1 && (
                <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-bold text-white" style={{ background: "#1A56E8" }}>
                  {selectedServices.length} selected
                </span>
              )}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {serviceTypes.map(s => {
                const isSelected = selectedServices.includes(s.value)
                return (
                  <button key={s.value} type="button" onClick={() => toggleService(s.value)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left transition-all"
                    style={{
                      borderColor: isSelected ? s.color : "#e2e8f0",
                      borderWidth: isSelected ? "2px" : "1px",
                      background: isSelected ? s.color + "20" : "white",
                    }}>
                    <span className="w-3 h-3 rounded-full shrink-0 flex items-center justify-center"
                      style={{ background: isSelected ? s.color : "#e2e8f0" }}>
                      {isSelected && <span className="text-white leading-none" style={{ fontSize: 8 }}>✓</span>}
                    </span>
                    <span className="text-xs text-slate-700 leading-tight">{s.label}</span>
                  </button>
                )
              })}
            </div>
            {selectedServices.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="text-xs text-slate-500 font-semibold">Selected:</span>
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

          {(selectedServices.includes("tenting_preparing_details") || selectedServices.includes("fumigation")) && (
            <div className="bg-fuchsia-50 border border-fuchsia-200 rounded-xl p-4">
              <label className={labelClass}>Tent Size (M = 1,000 cu ft)</label>
              <div className="relative max-w-xs">
                <input type="number" min="0" step="1" value={form.tent_size_cuft}
                  onChange={e => set("tent_size_cuft", e.target.value)}
                  className={inputClass + " pr-14"} placeholder="e.g. 18500" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">cu ft</span>
              </div>
            </div>
          )}

          {selectedServices.includes("fumigation") && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-600 space-y-2">
            <p><span className="font-semibold text-slate-700">Fumigation schedule:</span> Mon-Thu 9:30 AM (2.5 h) - Fri-Sat 8:30 AM (3.5 h). Always finished by 12:00 PM so gas and utilities can be restored.</p>
            {form.scheduled_date && new Date(form.scheduled_date + "T12:00:00Z").getUTCDay() === 0 && (
              <p className="text-red-600 font-semibold">Sunday is not a work day. Pick another date.</p>
            )}
            <button type="button" onClick={() => applyFumigationSlot(form.scheduled_date)}
              className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-semibold">
              Apply fumigation time
            </button>
          </div>
        )}

{/* Real Estate subtype */}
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Priority</label>
              <select value={form.priority} onChange={e => set("priority", e.target.value)} className={inputClass}>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Assign Technician</label>
              <select value={form.technician_id} onChange={e => set("technician_id", e.target.value)} className={inputClass}>
                <option value="">Unassigned</option>
                {technicians.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.users?.full_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Date</label>
              <input type="date" value={form.scheduled_date} onChange={e => { set("scheduled_date", e.target.value); if (selectedServices.includes("fumigation")) applyFumigationSlot(e.target.value) }} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Time</label>
              <input type="time" value={form.scheduled_time} onChange={e => set("scheduled_time", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Duration</label>
              <select value={form.duration} onChange={e => set("duration", e.target.value)} className={inputClass}>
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
        </div>

        {/* Payment */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide mb-4">Payment</h2>
          <div>
            <label className={labelClass}>Amount to Collect ($)</label>
            <div className="relative max-w-xs">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">$</span>
              <input type="number" step="0.01" min="0" value={form.amount_to_collect}
                onChange={e => set("amount_to_collect", e.target.value)}
                className="w-full pl-7 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                placeholder="0.00" />
            </div>
            <p className="text-xs text-slate-400 mt-1">The technician will mark it as collected on site.</p>
          </div>
        </div>

        {/* Notes */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wide mb-4">Notes</h2>
          <textarea value={form.office_notes} onChange={e => set("office_notes", e.target.value)}
            className={inputClass} rows={3} placeholder="Gate code, access instructions, special notes..." />
        </div>

        {error && <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

        <div className="flex gap-3">
          <button type="button" onClick={() => router.back()}
            className="px-5 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 bg-white">
            Cancel
          </button>
          <button type="submit" disabled={loading}
            className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white"
            style={{ background: primaryService?.color || "#1A56E8", opacity: loading ? 0.7 : 1 }}>
            {loading ? "Creating..." : "Schedule Job" + (selectedServices.length > 1 ? " (" + selectedServices.length + " services)" : "")}
          </button>
        </div>
      </form>
    </div>
  )
}
