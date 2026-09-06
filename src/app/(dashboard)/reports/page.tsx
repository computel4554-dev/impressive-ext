import { createClient } from "@/lib/supabase/server"
import { serviceLabels } from "@/lib/service-config"
import Link from "next/link"

const statusColor: Record<string,string> = {
  completed:        "bg-green-100 text-green-700",
  in_progress:      "bg-blue-100 text-blue-700",
  scheduled:        "bg-slate-100 text-slate-600",
  pending:          "bg-yellow-100 text-yellow-700",
  cancelled:        "bg-red-100 text-red-700",
  needs_followup:   "bg-orange-100 text-orange-700",
  rescheduled:      "bg-purple-100 text-purple-700",
  customer_no_show: "bg-rose-100 text-rose-700",
}

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
]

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
  const selectedMonth = searchParams.month ? parseInt(searchParams.month) : now.getMonth() + 1
  const selectedYear = searchParams.year ? parseInt(searchParams.year) : now.getFullYear()
  const selectedService = searchParams.service || ""
  const selectedTechnician = searchParams.technician || ""
  const selectedStatus = searchParams.status || ""

  // Date range for selected month
  const startDate = new Date(selectedYear, selectedMonth - 1, 1)
  const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59)

  // Build query
  let query = supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,amount_to_collect,amount_collected,customers(name,phone_primary),customer_properties(address,city),technicians(users(full_name))")
    .gte("scheduled_at", startDate.toISOString())
    .lte("scheduled_at", endDate.toISOString())
    .order("scheduled_at", { ascending: false })

  if (selectedService) query = query.eq("service_type", selectedService)
  if (selectedStatus) query = query.eq("status", selectedStatus)

  const { data: jobs } = await query
  let jobList = jobs || []

  // Filter by technician name (since it's a join)
  if (selectedTechnician) {
    jobList = jobList.filter((j: any) =>
      (j.technicians as any)?.users?.full_name === selectedTechnician
    )
  }

  // Get technicians for filter
  const { data: techs } = await supabase
    .from("technicians")
    .select("users(full_name)")
    .eq("active", true)
    .order("users(full_name)")

  // Totals
  const totalJobs = jobList.length
  const completedJobs = jobList.filter((j: any) => j.status === "completed").length
  const totalCollected = jobList
    .filter((j: any) => j.amount_collected)
    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)
  const totalPending = jobList
    .filter((j: any) => !j.amount_collected && j.amount_to_collect)
    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)

  // Year options
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]

  // All service types for filter
  const allServices = Object.entries(serviceLabels).sort((a, b) => a[1].localeCompare(b[1]))

  return (
    <div className="p-6 space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
  <div>
    <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
    <p className="text-sm text-slate-500 mt-0.5">
      {MONTHS[selectedMonth - 1]} {selectedYear}
    </p>
  </div>
  
    href={`/api/reports/pdf?month=${selectedMonth}&year=${selectedYear}${selectedService ? "&service=" + selectedService : ""}${selectedTechnician ? "&technician=" + encodeURIComponent(selectedTechnician) : ""}${selectedStatus ? "&status=" + selectedStatus : ""}`}
    target="_blank"
    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
    style={{ background: "#DC2626" }}>
    Export PDF
  </a>
</div>

      {/* Filters */}
      <form method="GET" action="/reports">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap gap-3 items-end">

          {/* Month */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Month</label>
            <select name="month" defaultValue={selectedMonth}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {MONTHS.map((m, i) => (
                <option key={i} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">Year</label>
            <select name="year" defaultValue={selectedYear}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          {/* Service */}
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

          {/* Technician */}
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

          {/* Status */}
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

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-slate-900">{totalJobs}</p>
          <p className="text-xs text-slate-400 mt-1">Total Jobs</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-green-600">{completedJobs}</p>
          <p className="text-xs text-slate-400 mt-1">Completed</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-blue-600">${totalCollected.toFixed(2)}</p>
          <p className="text-xs text-slate-400 mt-1">Collected</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-3xl font-bold text-amber-600">${totalPending.toFixed(2)}</p>
          <p className="text-xs text-slate-400 mt-1">Pending Payment</p>
        </div>
      </div>

      {/* Jobs table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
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
                            <p className={"text-sm font-bold " + (job.amount_collected ? "text-green-600" : "text-amber-600")}>
                              ${Number(job.amount_to_collect).toFixed(2)}
                            </p>
                            <p className="text-xs text-slate-400">
                              {job.amount_collected ? "Collected" : "Pending"}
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