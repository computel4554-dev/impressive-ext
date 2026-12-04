import { createClient } from "@/lib/supabase/server"
import { ClipboardList, Search } from "lucide-react"
import Link from "next/link"

const statusColor: Record<string,string> = {
  completed:   "bg-green-100 text-green-700",
  in_progress: "bg-blue-100 text-blue-700",
  scheduled:   "bg-slate-100 text-slate-600",
  pending:     "bg-yellow-100 text-yellow-700",
  overdue:     "bg-red-100 text-red-700",
  new:         "bg-slate-100 text-slate-500",
  cancelled:   "bg-slate-100 text-slate-400",
  rescheduled: "bg-purple-100 text-purple-700",
  customer_no_show: "bg-rose-100 text-rose-700",
  needs_followup: "bg-orange-100 text-orange-700",
  on_hold: "bg-amber-100 text-amber-700",
}

const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents", flea_treatment: "Flea Treatment",
  rodent_inspection: "Rodent Inspection", rodent_exclusion: "Rodent Exclusion",
  wasp_removal: "Wasp Removal", bedbug_treatment: "Bedbug Treatment",
  bedbug_inspection: "Bedbug Inspection",
  crew_work: "Crew Work Real Estate", quote_over_the_phone: "Quote Over the Phone", /* PATCH:services-crew-quote-v1 */
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: { q?: string, status?: string }
}) {
  const supabase = await createClient()
  const q = searchParams.q || ""
  const statusFilter = searchParams.status || ""

  let query = supabase
    .from("jobs")
    .select("id,job_number,status,service_type,service_types,scheduled_at,priority,customers(name),technicians(users(full_name))")
    .order("scheduled_at", { ascending: false })
    .limit(100)

  if (statusFilter) {
    query = query.eq("status", statusFilter)
  }

  const { data: jobs } = await query
  let list = jobs || []

  // Filter by search term client-side for job number and customer name
  if (q) {
    list = list.filter((j: any) =>
      j.job_number?.toLowerCase().includes(q.toLowerCase()) ||
      j.customers?.name?.toLowerCase().includes(q.toLowerCase()) ||
      j.service_type?.toLowerCase().includes(q.toLowerCase())
    )
  }

  const statuses = [
    { value: "", label: "All" },
    { value: "scheduled", label: "Scheduled" },
    { value: "in_progress", label: "In Progress" },
    { value: "pending", label: "Pending" },
    { value: "on_hold", label: "On Hold" },
    { value: "completed", label: "Completed" },
    { value: "needs_followup", label: "Follow-up" },
    { value: "cancelled", label: "Cancelled" },
  ]

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Jobs</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {q || statusFilter ? `${list.length} results` : `${list.length} jobs`}
          </p>
        </div>
        <a href="/jobs/new"
          className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white shrink-0"
          style={{ background: "#1A56E8" }}>
          + New Job
        </a>
      </div>

      {/* Search + filters */}
      <div className="space-y-3">
        <form method="GET" action="/jobs">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Search by job number, customer or service..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
            />
            {(statusFilter) && (
              <input type="hidden" name="status" value={statusFilter} />
            )}
          </div>
        </form>

        {/* Status filter pills */}
        <div className="flex gap-2 flex-wrap">
          {statuses.map(s => (
            <a key={s.value}
              href={`/jobs?${s.value ? `status=${s.value}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${statusFilter === s.value ? "text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"}`}
              style={{ background: statusFilter === s.value ? "#1A56E8" : undefined }}>
              {s.label}
            </a>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Job #</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Customer</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Service</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Scheduled</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Technician</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {list.length === 0 ? (
              <tr><td colSpan={6} className="py-12 text-center text-slate-400">
                <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>{q || statusFilter ? "No jobs found" : "No jobs yet"}</p>
                {(q || statusFilter) && (
                  <a href="/jobs" className="text-blue-600 text-sm mt-1 inline-block hover:underline">
                    Show all jobs
                  </a>
                )}
              </td></tr>
            ) : list.map((j: any) => (
              <tr key={j.id} className="hover:bg-slate-50/50 transition-colors cursor-pointer">
                <td className="px-5 py-3">
                  <Link href={`/jobs/${j.id}`} className="font-mono text-xs font-medium text-blue-700 hover:underline">
                    {j.job_number}
                  </Link>
                </td>
                <td className="px-5 py-3 font-medium text-slate-800">{j.customers?.name || "—"}</td>
                <td className="px-5 py-3 text-slate-600">{(j.service_types?.length ? j.service_types : [j.service_type]).map((s: string) => serviceLabels[s] || s).join(", ")}</td>
                <td className="px-5 py-3 text-slate-500">
                  {j.scheduled_at ? new Date(j.scheduled_at).toLocaleDateString("en-US",{
                    month:"short", day:"numeric", year:"numeric", timeZone:"America/Los_Angeles"
                  }) : "—"}
                </td>
                <td className="px-5 py-3 text-slate-500">
                  {j.technicians?.users?.full_name || <span className="text-amber-600 font-medium">Unassigned</span>}
                </td>
                <td className="px-5 py-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusColor[j.status] || "bg-slate-100 text-slate-500"}`}>
                    {j.status?.replace(/_/g," ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}