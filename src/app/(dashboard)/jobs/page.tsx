import { createClient } from "@/lib/supabase/server"
import { ClipboardList } from "lucide-react"
import Link from "next/link"

const statusColor: Record<string,string> = {
  completed:   "bg-green-100 text-green-700",
  in_progress: "bg-blue-100 text-blue-700",
  scheduled:   "bg-slate-100 text-slate-600",
  pending:     "bg-yellow-100 text-yellow-700",
  overdue:     "bg-red-100 text-red-700",
  new:         "bg-slate-100 text-slate-500",
  cancelled:   "bg-slate-100 text-slate-400",
}

export default async function JobsPage() {
  const supabase = await createClient()
  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,priority,customers(name),technicians(users(full_name))")
    .order("scheduled_at", { ascending: false })
    .limit(50)

  const list = jobs || []

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Jobs</h1>
          <p className="text-sm text-slate-500 mt-0.5">{list.length} jobs</p>
        </div>
        <a href="/jobs/new" className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: "#1A56E8" }}>
          + New Job
        </a>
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
                <p>No jobs yet — <a href="/jobs/new" className="text-blue-600 underline">create the first one</a></p>
              </td></tr>
            ) : list.map((j: any) => (
              <tr key={j.id} className="hover:bg-slate-50/50 transition-colors cursor-pointer">
                <td className="px-5 py-3">
                  <Link href={`/jobs/${j.id}`} className="font-mono text-xs font-medium text-blue-700 hover:underline">
                    {j.job_number}
                  </Link>
                </td>
                <td className="px-5 py-3 font-medium text-slate-800">{j.customers?.name || "—"}</td>
                <td className="px-5 py-3 text-slate-600 capitalize">{j.service_type?.replace(/_/g," ")}</td>
                <td className="px-5 py-3 text-slate-500">
                  {j.scheduled_at ? new Date(j.scheduled_at).toLocaleDateString("en-US",{ month:"short", day:"numeric", year:"numeric" }) : "—"}
                </td>
                <td className="px-5 py-3 text-slate-500">{j.technicians?.users?.full_name || <span className="text-amber-600 font-medium">Unassigned</span>}</td>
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
