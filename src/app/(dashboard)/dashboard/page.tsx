import { createClient } from "@/lib/supabase/server"
import { CalendarDays, Users, ClipboardList, CheckCircle2 } from "lucide-react"
import { redirect } from "next/navigation"
import Link from "next/link"

export default async function DashboardPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("auth_id", user.id)
      .single()
    if (profile?.role === "technician") {
      redirect("/my-jobs")
    }
  }

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
    timeZone: "America/Los_Angeles"
  })

  // Fix timezone — calculate Pacific day bounds correctly on UTC server
  const now = new Date()
  const todayPacific = now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })
  const utcH = now.getUTCHours()
  const ptH = parseInt(now.toLocaleTimeString("en-US", {
    timeZone: "America/Los_Angeles", hour: "numeric", hour12: false
  }))
  const offsetH = (utcH - ptH + 24) % 24
  const start = new Date(todayPacific + "T00:00:00Z")
  start.setUTCHours(offsetH, 0, 0, 0)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1)

  const [{ data: jobs }, { count: techCount }, { count: custCount }] = await Promise.all([
    supabase.from("jobs").select("id,job_number,status,scheduled_at,service_type")
      .gte("scheduled_at", start.toISOString())
      .lte("scheduled_at", end.toISOString())
      .order("scheduled_at"),
    supabase.from("technicians").select("*", { count: "exact", head: true }).eq("active", true),
    supabase.from("customers").select("*", { count: "exact", head: true }).eq("account_status", "active"),
  ])

  const todayJobs = jobs || []
  const completed = todayJobs.filter((j: any) => j.status === "completed").length
  const { data: dueJobs } = await supabase
    .from("jobs")
    .select("id,job_number,scheduled_at,amount_to_collect,customers(name)")
    .eq("status", "completed")
    .or("amount_collected.is.null,amount_collected.eq.false")
    .gt("amount_to_collect", 0)
    .order("scheduled_at", { ascending: true })
    .limit(1000)
  const due = (dueJobs || []).map((j: any) => ({
    ...j,
    amount: Number(j.amount_to_collect) || 0,
    days: j.scheduled_at ? Math.max(0, Math.floor((Date.now() - new Date(j.scheduled_at).getTime()) / 86400000)) : 0,
  }))
  const dueTotal = due.reduce((s: number, j: any) => s + j.amount, 0)
  const dueOver30 = due.filter((j: any) => j.days > 30).reduce((s: number, j: any) => s + j.amount, 0)
  const dueMoney = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const { data: subJobs } = await supabase
    .from("jobs")
    .select("sub_amount")
    .in("status", ["completed", "scheduled", "in_progress", "needs_followup"])
    .lte("scheduled_at", new Date().toISOString())
    .gt("sub_amount", 0)
    .is("sub_paid_at", null)
    .limit(2000)
  const subOwed = (subJobs || []).reduce((s: number, j: any) => s + (Number(j.sub_amount) || 0), 0)
  const subCount = (subJobs || []).length

  const statusColor: Record<string,string> = {
    completed:        "bg-green-100 text-green-700",
    in_progress:      "bg-blue-100 text-blue-700",
    on_hold:          "bg-amber-100 text-amber-700",
    scheduled:        "bg-slate-100 text-slate-600",
    pending:          "bg-yellow-100 text-yellow-700",
    cancelled:        "bg-red-100 text-red-700",
    needs_followup:   "bg-orange-100 text-orange-700",
    rescheduled:      "bg-purple-100 text-purple-700",
    customer_no_show: "bg-rose-100 text-rose-700",
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-0.5">{today}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Jobs Today",  value: todayJobs.length, icon: CalendarDays, color: "#1A56E8" },
          { label: "Completed",   value: completed,         icon: CheckCircle2, color: "#16a34a" },
          { label: "Technicians", value: techCount || 0,   icon: Users,        color: "#7c3aed" },
          { label: "Customers",   value: custCount || 0,   icon: ClipboardList,color: "#0891b2" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">{label}</p>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: color + "18" }}>
                <Icon className="h-4 w-4" style={{ color }} />
              </div>
            </div>
            <p className="text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm mb-5">
        <div className="px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">Sub Payables</h2>
            <p className="text-xs text-slate-400 mt-0.5">Owed to sub contractors for jobs already done</p>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right"><p className="text-xs text-slate-400">Owed</p><p className="text-xl font-bold text-amber-600">{dueMoney(subOwed)}</p></div>
            <div className="text-right"><p className="text-xs text-slate-400">Jobs</p><p className="text-xl font-bold text-slate-900">{subCount}</p></div>
            <Link href="/sub-payables" className="text-sm font-semibold text-blue-600 hover:underline">View all</Link>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">Pending Payments</h2>
            <p className="text-xs text-slate-400 mt-0.5">Completed jobs without a confirmed payment</p>
          </div>
          <Link href="/collections" className="text-sm font-semibold text-blue-600 hover:underline">View all →</Link>
        </div>
        {due.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">Nothing pending. All caught up.</div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-4 px-5 py-4 border-b border-slate-100">
              <div><p className="text-xs text-slate-400">Total</p><p className="text-xl font-bold text-amber-600">{dueMoney(dueTotal)}</p></div>
              <div><p className="text-xs text-slate-400">Jobs</p><p className="text-xl font-bold text-slate-900">{due.length}</p></div>
              <div><p className="text-xs text-slate-400">Overdue (30+ days)</p><p className="text-xl font-bold text-red-600">{dueMoney(dueOver30)}</p></div>
            </div>
            <div className="divide-y divide-slate-50">
              {due.slice(0, 5).map((j: any) => (
                <Link key={j.id} href="/collections" className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">
                  <span className={"text-xs font-semibold px-2 py-0.5 rounded-full " + (j.days > 30 ? "bg-red-100 text-red-700" : j.days > 7 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600")}>{j.days}d</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{(j.customers as any)?.name || "—"}</p>
                    <p className="text-xs text-slate-400">{j.job_number}</p>
                  </div>
                  <span className="text-sm font-bold text-slate-800">{dueMoney(j.amount)}</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Today&apos;s Schedule</h2>
        </div>
        {todayJobs.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <CalendarDays className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No jobs scheduled for today</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {todayJobs.map((job: any) => (
              <div key={job.id} className="flex items-center gap-4 px-5 py-3">
                <span className="text-xs text-slate-400 w-20 shrink-0 font-mono">
                  {job.scheduled_at
                    ? new Date(job.scheduled_at).toLocaleTimeString("en-US", {
                        hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles"
                      })
                    : "--"}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-800">{job.job_number}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{job.service_type?.replace(/_/g, " ")}</p>
                </div>
                <span className={"px-2.5 py-1 rounded-full text-xs font-semibold " + (statusColor[job.status] || "bg-slate-100 text-slate-500")}>
                  {job.status?.replace(/_/g, " ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
