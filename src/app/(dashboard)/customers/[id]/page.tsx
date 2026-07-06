import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { Phone, Mail, MapPin, ArrowLeft } from "lucide-react"
import Link from "next/link"

const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents",
}

const statusColor: Record<string,string> = {
  completed:   "bg-green-100 text-green-700",
  in_progress: "bg-blue-100 text-blue-700",
  scheduled:   "bg-slate-100 text-slate-600",
  pending:     "bg-yellow-100 text-yellow-700",
  overdue:     "bg-red-100 text-red-700",
  new:         "bg-slate-100 text-slate-500",
  cancelled:   "bg-slate-100 text-slate-400",
}

export default async function CustomerDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()

  const { data: customer } = await supabase
    .from("customers")
    .select("id,name,customer_type,email,phone_primary,phone_secondary,internal_notes,account_status")
    .eq("id", params.id)
    .single()

  if (!customer) notFound()

  const { data: properties } = await supabase
    .from("customer_properties")
    .select("id,address,city,state,zip,access_notes,is_primary")
    .eq("customer_id", params.id)

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,technicians(users(full_name))")
    .eq("customer_id", params.id)
    .order("scheduled_at", { ascending: false })
    .limit(20)

  const jobList = jobs || []
  const propList = properties || []
  const completed = jobList.filter(j => j.status === "completed").length

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <div className="flex items-center gap-3">
        <Link href="/customers"
          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{customer.name}</h1>
          <p className="text-sm text-slate-500 mt-0.5 capitalize">{customer.customer_type} · {customer.account_status}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-slate-900">{jobList.length}</p>
          <p className="text-xs text-slate-400 mt-1">Total Jobs</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-green-600">{completed}</p>
          <p className="text-xs text-slate-400 mt-1">Completed</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-blue-600">{jobList.length - completed}</p>
          <p className="text-xs text-slate-400 mt-1">Pending/Scheduled</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Contact Info</h2>
          {customer.phone_primary && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {customer.phone_primary}
            </div>
          )}
          {customer.phone_secondary && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Phone className="h-3.5 w-3.5 text-slate-300" />
              {customer.phone_secondary}
            </div>
          )}
          {customer.email && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Mail className="h-3.5 w-3.5 text-slate-400" />
              {customer.email}
            </div>
          )}
          {propList.map((p: any) => (
            <div key={p.id} className="flex items-start gap-2 text-sm text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p>{p.address}, {p.city} {p.state} {p.zip}</p>
                {p.access_notes && (
                  <p className="text-xs text-amber-600 mt-1 bg-amber-50 px-2 py-1 rounded">{p.access_notes}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Internal Notes</h2>
          {customer.internal_notes ? (
            <p className="text-sm text-slate-600 leading-relaxed">{customer.internal_notes}</p>
          ) : (
            <p className="text-sm text-slate-300 italic">No notes yet</p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">Service History</h2>
          <Link href={`/jobs/new`}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
            style={{ background: "#1A56E8" }}>
            + New Job
          </Link>
        </div>
        {jobList.length === 0 ? (
          <div className="py-10 text-center text-slate-400">
            <p className="text-sm">No service history yet</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {jobList.map((job: any) => (
              <Link key={job.id} href={`/jobs/${job.id}`}
                className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50/50 transition-colors">
                <div className="w-20 shrink-0">
                  <p className="text-xs text-slate-400">
                    {job.scheduled_at
                      ? new Date(job.scheduled_at).toLocaleDateString("en-US",{ month:"short", day:"numeric" })
                      : "—"}
                  </p>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800">{serviceLabels[job.service_type] || job.service_type}</p>
                  <p className="text-xs text-slate-400">{job.job_number} · {(job.technicians as any)?.users?.full_name || "Unassigned"}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${statusColor[job.status] || "bg-slate-100 text-slate-500"}`}>
                  {job.status?.replace(/_/g," ")}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}