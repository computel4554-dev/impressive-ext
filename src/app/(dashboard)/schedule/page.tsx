import { createClient } from "@/lib/supabase/server"

const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const TZ = "America/Los_Angeles"

const serviceColors: Record<string,string> = {
  pest_control:        "bg-blue-100 border-blue-400 text-blue-800",
  termite_inspection:  "bg-green-100 border-green-400 text-green-800",
  wood_repair:         "bg-orange-100 border-orange-400 text-orange-800",
  respray:             "bg-purple-100 border-purple-400 text-purple-800",
  roaches:             "bg-cyan-100 border-cyan-400 text-cyan-800",
  bees:                "bg-yellow-100 border-yellow-400 text-yellow-800",
  complaint:           "bg-red-100 border-red-400 text-red-800",
  property_management: "bg-slate-100 border-slate-400 text-slate-700",
  rodents:             "bg-amber-100 border-amber-400 text-amber-800",
}

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", timeZone: TZ
  })
}

function formatDate(isoString: string) {
  return new Date(isoString).toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: TZ
  })
}

function getDayInTZ(isoString: string) {
  const d = new Date(isoString)
  return {
    date: parseInt(d.toLocaleDateString("en-US", { day: "numeric", timeZone: TZ })),
    month: parseInt(d.toLocaleDateString("en-US", { month: "numeric", timeZone: TZ })) - 1,
    year: parseInt(d.toLocaleDateString("en-US", { year: "numeric", timeZone: TZ })),
    day: parseInt(d.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ }) === "Sun" ? "0" :
         d.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ }) === "Mon" ? "1" :
         d.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ }) === "Tue" ? "2" :
         d.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ }) === "Wed" ? "3" :
         d.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ }) === "Thu" ? "4" :
         d.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ }) === "Fri" ? "5" : "6"),
  }
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { week?: string }
}) {
  const supabase = await createClient()
  const weekOffset = parseInt(searchParams.week || "0")

  const now = new Date()
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - now.getDay() + weekOffset * 7)
  startOfWeek.setHours(0,0,0,0)
  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 6)
  endOfWeek.setHours(23,59,59,999)

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,customers(name),technicians(users(full_name))")
    .gte("scheduled_at", startOfWeek.toISOString())
    .lte("scheduled_at", endOfWeek.toISOString())
    .order("scheduled_at")

  const list = jobs || []

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    return d
  })

  function jobsForDay(date: Date) {
    return list.filter((j: any) => {
      if (!j.scheduled_at) return false
      const jd = getDayInTZ(j.scheduled_at)
      return jd.date === date.getDate() &&
             jd.month === date.getMonth() &&
             jd.year === date.getFullYear()
    })
  }

  const isToday = (date: Date) => {
    const t = new Date()
    return date.getDate() === t.getDate() &&
           date.getMonth() === t.getMonth() &&
           date.getFullYear() === t.getFullYear()
  }

  const prevWeek = weekOffset - 1
  const nextWeek = weekOffset + 1
  const isCurrentWeek = weekOffset === 0

  const rangeLabel = startOfWeek.getMonth() === endOfWeek.getMonth()
    ? `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} – ${endOfWeek.getDate()}, ${endOfWeek.getFullYear()}`
    : `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} – ${MONTHS[endOfWeek.getMonth()]} ${endOfWeek.getDate()}, ${endOfWeek.getFullYear()}`

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center gap-3">
        <a href="/jobs/new"
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white shrink-0"
          style={{ background: "#1A56E8" }}>
          + New Job
        </a>

        <a href="?week=0"
          className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${isCurrentWeek ? "bg-slate-100 text-slate-400 border-slate-200 pointer-events-none" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`}>
          Today
        </a>

        <div className="flex items-center gap-1">
          <a href={`?week=${prevWeek}`}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors text-lg font-bold">
            ‹
          </a>
          <a href={`?week=${nextWeek}`}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors text-lg font-bold">
            ›
          </a>
        </div>

        <h2 className="text-lg font-semibold text-slate-800">{rangeLabel}</h2>

        <div className="ml-auto">
          {list.length > 0 && (
            <span className="text-sm text-slate-500">{list.length} job{list.length !== 1 ? "s" : ""} this week</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2">
        {days.map((day, i) => {
          const dayJobs = jobsForDay(day)
          const today = isToday(day)
          return (
            <div key={i} className={`rounded-xl border shadow-sm overflow-hidden ${today ? "border-blue-400 ring-2 ring-blue-200" : "border-slate-200"}`}>
              <div className={`px-2 py-2 text-center ${today ? "bg-blue-600" : "bg-slate-50 border-b border-slate-200"}`}>
                <p className={`text-xs font-semibold uppercase tracking-wide ${today ? "text-blue-200" : "text-slate-400"}`}>
                  {DAYS[day.getDay()]}
                </p>
                <p className={`text-xl font-bold leading-tight ${today ? "text-white" : "text-slate-700"}`}>
                  {day.getDate()}
                </p>
                {dayJobs.length > 0 && (
                  <p className={`text-xs mt-0.5 ${today ? "text-blue-200" : "text-slate-400"}`}>
                    {dayJobs.length} job{dayJobs.length !== 1 ? "s" : ""}
                  </p>
                )}
              </div>
              <div className="p-1.5 bg-white min-h-28 space-y-1">
                {dayJobs.length === 0 ? (
                  <p className="text-xs text-slate-200 text-center pt-4">–</p>
                ) : dayJobs.map((job: any) => {
                  const colorCls = serviceColors[job.service_type] || "bg-slate-100 border-slate-300 text-slate-700"
                  const time = job.scheduled_at ? formatTime(job.scheduled_at) : ""
                  return (
                    <a key={job.id} href={`/jobs/${job.id}`}
                      className={`block rounded-md border-l-2 px-2 py-1 text-xs cursor-pointer hover:opacity-80 transition-opacity ${colorCls}`}>
                      <p className="font-bold truncate">{(job.customers as any)?.name || "Unknown"}</p>
                      <p className="opacity-70 truncate">{time} · {job.service_type?.replace(/_/g," ")}</p>
                    </a>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {list.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800">Jobs this week</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {list.map((job: any) => (
              <a key={job.id} href={`/jobs/${job.id}`}
                className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50 transition-colors">
                <div className="w-20 shrink-0">
                  <p className="text-xs font-bold text-slate-700">
                    {job.scheduled_at ? new Date(job.scheduled_at).toLocaleDateString("en-US",{ weekday:"short", timeZone: TZ }) : "—"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {job.scheduled_at ? formatTime(job.scheduled_at) : ""}
                  </p>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800">{(job.customers as any)?.name || "Unknown"}</p>
                  <p className="text-xs text-slate-400">{job.service_type?.replace(/_/g," ")} · {job.job_number}</p>
                </div>
                <p className="text-xs text-slate-400 shrink-0">
                  {(job.technicians as any)?.users?.full_name || "Unassigned"}
                </p>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 ${serviceColors[job.service_type] || "bg-slate-100 text-slate-500"}`}>
                  {job.status?.replace(/_/g," ")}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}