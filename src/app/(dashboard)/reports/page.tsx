import { createClient } from "@/lib/supabase/server"
import { serviceLabels } from "@/lib/service-config"
import Link from "next/link"
import { laParts, laToDate } from "@/lib/la-time"

const statusColor: Record<string,string> = {
  completed:        "bg-green-100 text-green-700",
  in_progress:      "bg-blue-100 text-blue-700",
  scheduled:        "bg-slate-100 text-slate-600",
  pending:          "bg-yellow-100 text-yellow-700",
  cancelled:        "bg-red-100 text-red-700",
  needs_followup:   "bg-orange-100 text-orange-700",
  rescheduled:      "bg-purple-100 text-purple-700",
  customer_no_show: "bg-rose-100 text-rose-700",
  on_hold:          "bg-amber-100 text-amber-700",
}

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
]

const NOT_BILLABLE = ["cancelled", "customer_no_show", "rescheduled"]

const money = (n: number) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function amountState(job: any) {
  if (job.amount_collected) return { label: "Marked collected", color: "text-green-600" }
  if (job.status === "completed") return { label: "To collect", color: "text-amber-600" }
  if (NOT_BILLABLE.includes(job.status)) return { label: "Not billable", color: "text-slate-400" }
  return { label: "Scheduled", color: "text-slate-500" }
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: {
    service?: string
    technician?: string
    month?: string
    year?: string
    status?: string
  }
}) {
  const supabase = await createClient()

  const now = new Date()
  const selectedMonth = searchParams.month ? parseInt(searchParams.month) : laParts(now).month + 1
  const selectedYear = searchParams.year ? parseInt(searchParams.year) : laParts(now).year
  const selectedService = searchParams.service || ""
  const selectedTechnician = searchParams.technician || ""
  const selectedStatus = searchParams.status || ""

  const nextYear = selectedMonth === 12 ? selectedYear + 1 : selectedYear
  const nextMonth = selectedMonth === 12 ? 0 : selectedMonth
  const startDate = laToDate(selectedYear, selectedMonth - 1, 1, 0, 0)
  const endDate = new Date(laToDate(nextYear, nextMonth, 1, 0, 0).getTime() - 1)

  let query = supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,amount_to_collect,amount_collected,amount_paid,customers(name,phone_primary),customer_properties(address,city),technicians(users(full_name))")
    .gte("scheduled_at", startDate.toISOString())
    .lte("scheduled_at", endDate.toISOString())
    .order("scheduled_at", { ascending: false })

  if (selectedService) query = query.eq("service_type", selectedService)
  if (selectedStatus) query = query.eq("status", selectedStatus)

  const { data: jobs } = await query
  let jobList = jobs || []

  if (selectedTechnician) {
    jobList = jobList.filter((j: any) =>
      (j.technicians as any)?.users?.full_name === selectedTechnician
    )
  }

  const { data: techs } = await supabase
    .from("technicians")
    .select("users(full_name)")
    .eq("active", true)

  const totalJobs = jobList.length
  const completedJobs = jobList.filter((j: any) => j.status === "completed").length
  const totalCollected = jobList
    .filter((j: any) => j.amount_collected)
    .reduce((sum: number, j: any) => sum + (j.amount_paid != null ? Number(j.amount_paid) || 0 : Number(j.amount_to_collect) || 0), 0)
  const toCollect = jobList
    .filter((j: any) => j.status === "completed" && !j.amount_collected && j.amount_to_collect)
    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)
  const upcoming = jobList
    .filter((j: any) => j.status !== "completed" && !NOT_BILLABLE.includes(j.status) && !j.amount_collected && j.amount_to_collect)
    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)

  const currentYear = laParts(now).year
  const years = [currentYear - 1, currentYear, currentYear + 1]
  const allServices = Object.entries(serviceLabels).sort((a, b) => a[1].localeCompare(b[1]))

  const pdfUrl = `/api/reports/pdf?month=${selectedMonth}&year=${selectedYear}${selectedService ? "&service=" + selectedService : ""}${selectedTechnician ? "&technician=" + encodeURIComponent(selectedTechnician) : ""}${selectedStatus ? "&status=" + selectedStatus : ""}`

  return (
    <div className="p-6 space-y-5 max-w-6xl">

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">{MONTHS[selectedMonth - 1]} {selectedYear}</p>
        </div>
        <a href={pdfUrl} target="_blank"
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
          style={{ background: "#DC2626" }}>
          Export PDF
        </a>
      </div>

      <form method="GET" action="/reports">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Month</label>
            <select name="month" defaultValue={selectedMonth}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {MONTHS.map((m, i) => (
                <option key={i} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Year</label>
            <select name="year" defaultValue={selectedYear}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Service</label>
            <select name="service" defaultValue={selectedService}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Services</option>
              {allServices.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Technician</label>
            <select name="technician" defaultValue={selectedTechnician}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Technicians</option>
              {(techs || []).map((t: any) => (
                <option key={t.users?.full_name} value={t.users?.full_name}>
                  {t.users?.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Status</label>
            <select name="status" defaultValue={selectedStatus}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Status</option>
              <option value="completed">Completed</option>
              <option value="scheduled">Scheduled</option>
              <option value="cancelled">Cancelled</option>
              <option value="customer_no_show">Customer No Show</option>
              <option value="needs_followup">Needs Follow-up</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="on_hold">On Hold</option>
            </select>
          </div>

          <button type="submit"
            className="px-5 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: "#1A56E8" }}>
            Apply Filters
          </button>

          {(selectedService || selectedTechnician || selectedStatus) && (
            <a href={`/reports?month=${selectedMonth}&year=${selectedYear}`}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 border border-slate-200 bg-white">
              Clear
            </a>
          )}
        </div>
      </form>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-slate-900">{totalJobs}</p>
          <p className="text-xs text-slate-400 mt-1">Total Jobs</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-green-600">{completedJobs}</p>
          <p className="text-xs text-slate-400 mt-1">Completed</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-blue-600">{money(totalCollected)}</p>
          <p className="text-xs text-slate-400 mt-1">Marked Collected</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{money(toCollect)}</p>
          <p className="text-xs text-slate-400 mt-1">To Collect (completed jobs)</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-slate-500">{money(upcoming)}</p>
          <p className="text-xs text-slate-400 mt-1">Scheduled (not done yet)</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">
            {totalJobs} job{totalJobs !== 1 ? "s" : ""}
            {selectedService ? ` — ${serviceLabels[selectedService] || selectedService}` : ""}
          </h2>
        </div>

        {jobList.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <p className="text-sm">No jobs found for the selected filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Job #</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Customer</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Service</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Technician</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {jobList.map((job: any) => {
                  const customer = job.customers as any
                  const property = job.customer_properties as any
                  const tech = (job.technicians as any)?.users?.full_name
                  const date = job.scheduled_at
                    ? new Date(job.scheduled_at).toLocaleDateString("en-US", {
                        month: "short", day: "numeric", timeZone: "America/Los_Angeles"
                      })
                    : "—"
                  const time = job.scheduled_at
                    ? new Date(job.scheduled_at).toLocaleTimeString("en-US", {
                        hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles"
                      })
                    : ""

                  return (
                    <tr key={job.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        <p className="font-medium">{date}</p>
                        <p className="text-xs text-slate-400">{time}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Link href={"/jobs/" + job.id}
                          className="font-mono text-xs text-blue-600 hover:underline">
                          {job.job_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{customer?.name}</p>
                        <p className="text-xs text-slate-400">{property?.address}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {serviceLabels[job.service_type] || job.service_type}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {tech || <span className="text-slate-300">Unassigned</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={"px-2 py-0.5 rounded-full text-xs font-semibold " + (statusColor[job.status] || "bg-slate-100 text-slate-500")}>
                          {job.status?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {job.amount_to_collect ? (
                          <div>
                            <p className={"text-sm font-bold " + amountState(job).color}>
                              ${Number(job.amount_to_collect).toFixed(2)}
                            </p>
                            <p className="text-xs text-slate-400">
                              {amountState(job).label}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
