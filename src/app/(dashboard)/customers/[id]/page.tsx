import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { Phone, Mail, MapPin, ArrowLeft, Calendar, ClipboardList, CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { DeleteCustomerButton } from "./DeleteCustomerButton"
const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents",
}

const serviceColors: Record<string,string> = {
  pest_control: "#2563EB", termite_inspection: "#16A34A", wood_repair: "#EA580C",
  respray: "#7C3AED", roaches: "#0891B2", bees: "#CA8A04", complaint: "#DC2626",
  property_management: "#6B7280", rodents: "#92400E",
}

const statusColor: Record<string,string> = {
  completed:   "bg-green-100 text-green-700",
  in_progress: "bg-blue-100 text-blue-700",
  scheduled:   "bg-slate-100 text-slate-600",
  pending:     "bg-yellow-100 text-yellow-700",
  overdue:     "bg-red-100 text-red-700",
  cancelled:   "bg-slate-100 text-slate-400",
  rescheduled: "bg-purple-100 text-purple-700",
}

export default async function CustomerDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()

  const { data: customer } = await supabase
    .from("customers")
    .select("id,name,customer_type,email,phone_primary,phone_secondary,internal_notes,account_status,created_at")
    .eq("id", params.id)
    .single()

  if (!customer) notFound()

  const { data: properties } = await supabase
    .from("customer_properties")
    .select("id,address,city,state,zip,access_notes,is_primary")
    .eq("customer_id", params.id)

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,office_notes,technician_notes,technicians(users(full_name))")
    .eq("customer_id", params.id)
    .order("scheduled_at", { ascending: false })
    .limit(20)

  const jobList = jobs || []
  const propList = properties || []
  const completed = jobList.filter(j => j.status === "completed").length
  const primaryProp = propList.find(p => p.is_primary) || propList[0]

  // Years as customer
  const since = customer.created_at ? new Date(customer.created_at).getFullYear() : new Date().getFullYear()
  const years = new Date().getFullYear() - since

  // Next scheduled job
  const nextJob = jobList.find(j =>
    j.status === "scheduled" && j.scheduled_at && new Date(j.scheduled_at) > new Date()
  )

  // Initials
  const initials = customer.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/customers"
          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </Link>
        <div>
          <div className="flex items-center justify-between w-full">
  <p className="text-xs text-slate-400">Customers / <span className="text-slate-600">{customer.name}</span></p>
 <div className="flex items-center gap-2">
  <Link href={`/customers/${customer.id}/edit`}
    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
    style={{ background: "#1A56E8" }}>
    Edit
  </Link>
  <DeleteCustomerButton customerId={customer.id} customerName={customer.name} />
</div> 
</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-5">
        {/* Left column — customer info */}
        <div className="space-y-4">
          {/* Profile card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5" style={{ background: "linear-gradient(135deg, #0A2A7A 0%, #1A56E8 100%)" }}>
              <div className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-xl mb-3"
                style={{ background: "#E04000" }}>
                {initials}
              </div>
              <h1 className="text-xl font-bold text-white">{customer.name}</h1>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white capitalize">
                  {customer.customer_type}
                </span>
                {since && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white">
                    Since {since}
                  </span>
                )}
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${customer.account_status === "active" ? "bg-green-400/30 text-green-100" : "bg-slate-400/30 text-slate-200"}`}>
                  ✓ {customer.account_status}
                </span>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {customer.phone_primary && (
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <a href={`tel:${customer.phone_primary}`} className="hover:text-blue-600">
                    {customer.phone_primary}
                  </a>
                </div>
              )}
              {customer.email && (
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {customer.email}
                </div>
              )}
              {primaryProp && (
                <div className="flex items-start gap-2 text-sm text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <span>{primaryProp.address}, {primaryProp.city} {primaryProp.state}</span>
                </div>
              )}
              {primaryProp?.access_notes && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                  🔑 {primaryProp.access_notes}
                </div>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 text-center">
              <p className="text-2xl font-bold text-slate-900">{jobList.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Visits</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 text-center">
              <p className="text-2xl font-bold text-slate-900">{years > 0 ? years : "<1"}</p>
              <p className="text-xs text-slate-400 mt-0.5">Yrs</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 text-center">
              <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto mb-0.5" />
              <p className="text-xs text-slate-400">Active</p>
            </div>
          </div>

          {/* Next visit */}
          {nextJob && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Next Scheduled Visit</h3>
              <div className="flex items-center gap-3">
                <div className="text-center bg-blue-600 rounded-xl p-2 shrink-0 min-w-12">
                  <p className="text-xs text-blue-200 font-semibold">
                    {nextJob.scheduled_at ? new Date(nextJob.scheduled_at).toLocaleDateString("en-US",{ month:"short", timeZone:"America/Los_Angeles" }) : ""}
                  </p>
                  <p className="text-xl font-bold text-white leading-none">
                    {nextJob.scheduled_at ? new Date(nextJob.scheduled_at).toLocaleDateString("en-US",{ day:"numeric", timeZone:"America/Los_Angeles" }) : ""}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 text-sm">{serviceLabels[nextJob.service_type] || nextJob.service_type}</p>
                  <p className="text-xs text-slate-400">
                    {nextJob.scheduled_at ? new Date(nextJob.scheduled_at).toLocaleTimeString("en-US",{ hour:"numeric", minute:"2-digit", timeZone:"America/Los_Angeles" }) : ""}
                    {(nextJob.technicians as any)?.users?.full_name ? ` · ${(nextJob.technicians as any).users.full_name}` : ""}
                  </p>
                </div>
              </div>
              <Link href={`/jobs/new`}
                className="mt-3 flex items-center justify-center w-full py-2 rounded-lg text-xs font-semibold text-white"
                style={{ background: "#1A56E8" }}>
                + Schedule Visit
              </Link>
            </div>
          )}

          {!nextJob && (
            <Link href="/jobs/new"
              className="flex items-center justify-center w-full py-3 rounded-xl text-sm font-semibold text-white"
              style={{ background: "#1A56E8" }}>
              + Schedule Visit
            </Link>
          )}
        </div>

        {/* Right column — service history */}
        <div className="col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h2 className="font-semibold text-slate-800">Service History</h2>
                <span className="text-xs text-slate-400">{jobList.length} visits</span>
              </div>
            </div>

            {jobList.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No service history yet</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {jobList.map((job: any) => (
                  <Link key={job.id} href={`/jobs/${job.id}`}
                    className="flex items-start gap-4 px-5 py-4 hover:bg-slate-50/50 transition-colors">
                    <div className="shrink-0 text-center w-12">
                      <p className="text-xs font-bold text-slate-700">
                        {job.scheduled_at ? new Date(job.scheduled_at).toLocaleDateString("en-US",{ month:"short", timeZone:"America/Los_Angeles" }) : "—"}
                      </p>
                      <p className="text-lg font-bold text-slate-900 leading-none">
                        {job.scheduled_at ? new Date(job.scheduled_at).toLocaleDateString("en-US",{ day:"numeric", timeZone:"America/Los_Angeles" }) : ""}
                      </p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: serviceColors[job.service_type] || "#6B7280" }}></span>
                        <p className="text-sm font-semibold text-slate-800">
                          {serviceLabels[job.service_type] || job.service_type}
                        </p>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusColor[job.status] || "bg-slate-100 text-slate-500"}`}>
                          {job.status?.replace(/_/g," ")}
                        </span>
                      </div>
                      {(job.technicians as any)?.users?.full_name && (
                        <p className="text-xs text-slate-400 mb-1">
                          {(job.technicians as any).users.full_name}
                          {job.scheduled_at ? ` · ${new Date(job.scheduled_at).toLocaleTimeString("en-US",{ hour:"numeric", minute:"2-digit", timeZone:"America/Los_Angeles" })}` : ""}
                        </p>
                      )}
                      {job.technician_notes && (
                        <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2 mt-1 line-clamp-2">
                          {job.technician_notes}
                        </p>
                      )}
                      {job.office_notes && !job.technician_notes && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-1">{job.office_notes}</p>
                      )}
                    </div>
                    <span className="text-xs text-slate-300 shrink-0">→</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Internal notes */}
          {customer.internal_notes && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Office Notes</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{customer.internal_notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}