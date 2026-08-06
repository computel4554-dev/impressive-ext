import { createClient } from "@/lib/supabase/server"
import { serviceLabels, serviceColors, serviceEmojis } from "@/lib/service-config"

const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]
const DAYS_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const TZ = "America/Los_Angeles"
const START_HOUR = 6
const END_HOUR = 20
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => i + START_HOUR)
const CELL_HEIGHT = 56

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", timeZone: TZ
  })
}

function getLocalHour(isoString: string) {
  return parseInt(new Date(isoString).toLocaleTimeString("en-US", {
    hour: "numeric", hour12: false, timeZone: TZ
  }))
}

function getLocalMinute(isoString: string) {
  return new Date(isoString).getMinutes()
}

function isSameDay(isoString: string, date: Date) {
  return new Date(isoString).toLocaleDateString("en-US", { timeZone: TZ }) ===
         date.toLocaleDateString("en-US", { timeZone: TZ })
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { week?: string, view?: string }
}) {
  const supabase = await createClient()
  const weekOffset = parseInt(searchParams.week || "0")
  const viewMode = searchParams.view || "week" // "week" or "day"

  // Get current date in Pacific timezone
  const now = new Date()
  const nowPT = new Date(now.toLocaleString("en-US", { timeZone: TZ }))
  const dayOfWeek = nowPT.getDay()

  const startOfWeek = new Date(nowPT)
  startOfWeek.setDate(nowPT.getDate() - dayOfWeek + weekOffset * 7)
  startOfWeek.setHours(0,0,0,0)

  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 6)
  endOfWeek.setHours(23,59,59,999)

  // For day view, use today
  const todayPT = new Date(nowPT)
  todayPT.setHours(0,0,0,0)
  const tomorrowPT = new Date(todayPT)
  tomorrowPT.setDate(todayPT.getDate() + 1)

  const queryFrom = viewMode === "day" ? todayPT.toISOString() : startOfWeek.toISOString()
  const queryTo = viewMode === "day" ? tomorrowPT.toISOString() : endOfWeek.toISOString()

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,service_types,scheduled_at,estimated_duration_min,customers(name),technicians(users(full_name))")
    .gte("scheduled_at", queryFrom)
    .lte("scheduled_at", queryTo)
    .neq("status", "cancelled")
    .order("scheduled_at")

  const list = jobs || []

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    return d
  })

  const isToday = (date: Date) =>
    date.toLocaleDateString("en-US", { timeZone: TZ }) ===
    nowPT.toLocaleDateString("en-US", { timeZone: TZ })

  const prevWeek = weekOffset - 1
  const nextWeek = weekOffset + 1
  const isCurrentWeek = weekOffset === 0

  const rangeLabel = startOfWeek.getMonth() === endOfWeek.getMonth()
    ? `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} – ${endOfWeek.getDate()}, ${endOfWeek.getFullYear()}`
    : `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} – ${MONTHS[endOfWeek.getMonth()]} ${endOfWeek.getDate()}, ${endOfWeek.getFullYear()}`

  const todayLabel = nowPT.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: TZ
  })

  const nowHour = parseInt(nowPT.toLocaleTimeString("en-US", { hour: "numeric", hour12: false, timeZone: TZ }))
  const nowMinute = nowPT.getMinutes()
  const nowTop = ((nowHour - START_HOUR) * CELL_HEIGHT) + (nowMinute / 60 * CELL_HEIGHT)

  const todayJobs = list.filter(j => j.scheduled_at && isSameDay(j.scheduled_at, nowPT))
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())

  function JobEvent({ job, fullWidth = false }: { job: any, fullWidth?: boolean }) {
    const hour = getLocalHour(job.scheduled_at)
    const minute = getLocalMinute(job.scheduled_at)
    const duration = job.estimated_duration_min || 60
    const top = ((hour - START_HOUR) * CELL_HEIGHT) + (minute / 60 * CELL_HEIGHT)
    const height = Math.max(duration / 60 * CELL_HEIGHT, 22)
    const color = serviceColors[job.service_type] || "#6B7280"
    const emoji = serviceEmojis[job.service_type] || "📋"
    const services = job.service_types?.length > 1
      ? job.service_types.map((s: string) => serviceEmojis[s] || "📋").join(" ")
      : emoji

    return (
      <a href={"/jobs/" + job.id}
        className="absolute rounded-md px-2 py-0.5 text-white overflow-hidden hover:opacity-90 transition-opacity cursor-pointer z-10"
        style={{
          top,
          height,
          left: fullWidth ? 4 : 2,
          right: fullWidth ? 4 : 2,
          background: color,
        }}>
        <p className="text-xs font-bold leading-tight truncate">
          {services} {(job.customers as any)?.name || "Unknown"}
        </p>
        {height > 32 && (
          <p className="text-xs opacity-85 truncate leading-tight">
            {formatTime(job.scheduled_at)} · {serviceLabels[job.service_type] || job.service_type}
          </p>
        )}
        {height > 48 && (job.technicians as any)?.users?.full_name && (
          <p className="text-xs opacity-75 truncate leading-tight">
            {(job.technicians as any).users.full_name}
          </p>
        )}
      </a>
    )
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-white shrink-0 flex-wrap">
        <a href="/jobs/new"
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white shrink-0"
          style={{ background: "#1A56E8" }}>
          + New Job
        </a>

        {/* Today button — switches to day view */}
        <a href="?view=day"
          className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${viewMode === "day" ? "text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`}
          style={{ background: viewMode === "day" ? "#1A56E8" : undefined }}>
          Today
        </a>

        {/* Week view button */}
        <a href="?view=week&week=0"
          className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${viewMode === "week" ? "text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`}
          style={{ background: viewMode === "week" ? "#1A56E8" : undefined }}>
          Week
        </a>

        {viewMode === "week" && (
          <>
            <div className="flex items-center gap-1">
              <a href={"?view=week&week=" + prevWeek}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">‹</a>
              <a href={"?view=week&week=" + nextWeek}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">›</a>
            </div>
            <h2 className="text-base font-semibold text-slate-800">{rangeLabel}</h2>
          </>
        )}

        {viewMode === "day" && (
          <h2 className="text-base font-semibold text-slate-800">{todayLabel}</h2>
        )}

        <div className="ml-auto text-sm text-slate-400">
          {viewMode === "day"
            ? `${todayJobs.length} job${todayJobs.length !== 1 ? "s" : ""} today`
            : `${list.length} job${list.length !== 1 ? "s" : ""} this week`}
        </div>
      </div>

      {/* DAY VIEW */}
      {viewMode === "day" && (
        <div className="flex flex-1 overflow-hidden">
          {/* Time column */}
          <div className="w-14 shrink-0 border-r border-slate-200 bg-white overflow-hidden">
            <div className="h-12 border-b border-slate-200"></div>
            {HOURS.map(h => (
              <div key={h} className="border-b border-slate-100 flex items-start justify-end pr-2 pt-1" style={{ height: CELL_HEIGHT }}>
                <span className="text-xs text-slate-400">
                  {h === 12 ? "12 PM" : h > 12 ? `${h-12} PM` : `${h} AM`}
                </span>
              </div>
            ))}
          </div>

          {/* Single day column */}
          <div className="flex-1 overflow-auto">
            {/* Header */}
            <div className="h-12 border-b border-slate-200 bg-blue-50 flex flex-col items-center justify-center sticky top-0 z-10">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                {DAYS[nowPT.getDay()]}
              </p>
              <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white">
                {nowPT.getDate()}
              </div>
            </div>

            {/* Hour grid */}
            <div className="relative">
              {HOURS.map(h => (
                <div key={h} className="border-b border-slate-100" style={{ height: CELL_HEIGHT }}></div>
              ))}

              {/* Current time line */}
              {nowHour >= START_HOUR && nowHour <= END_HOUR && (
                <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: nowTop }}>
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                  <div className="flex-1 h-0.5 bg-red-500"></div>
                </div>
              )}

              {todayJobs.map((job: any) => (
                <JobEvent key={job.id} job={job} fullWidth={true} />
              ))}
            </div>

            {todayJobs.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-300">
                <p className="text-lg font-semibold">No jobs scheduled today</p>
                <a href="/jobs/new" className="mt-3 text-sm font-semibold text-blue-600">+ Schedule a job</a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === "week" && (
        <div className="flex flex-1 overflow-hidden">
          {/* Time column */}
          <div className="w-14 shrink-0 border-r border-slate-200 bg-white overflow-hidden">
            <div className="h-12 border-b border-slate-200"></div>
            {HOURS.map(h => (
              <div key={h} className="border-b border-slate-100 flex items-start justify-end pr-2 pt-1" style={{ height: CELL_HEIGHT }}>
                <span className="text-xs text-slate-400">
                  {h === 12 ? "12 PM" : h > 12 ? `${h-12} PM` : `${h} AM`}
                </span>
              </div>
            ))}
          </div>

          {/* Days columns */}
          <div className="flex-1 overflow-auto">
            <div className="flex min-w-0" style={{ minWidth: 600 }}>
              {days.map((day, i) => {
                const today = isToday(day)
                const dayJobs = list
                  .filter(j => j.scheduled_at && isSameDay(j.scheduled_at, day))
                  .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())

                return (
                  <div key={i} className="flex-1 min-w-0 border-r border-slate-200 last:border-0">
                    <div className={"h-12 border-b border-slate-200 flex flex-col items-center justify-center sticky top-0 z-10 " + (today ? "bg-blue-50" : "bg-white")}>
                      <p className={"text-xs font-semibold uppercase tracking-wide " + (today ? "text-blue-600" : "text-slate-400")}>
                        {DAYS_SHORT[day.getDay()]}
                      </p>
                      <div className={"w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold " + (today ? "bg-blue-600 text-white" : "text-slate-700")}>
                        {day.getDate()}
                      </div>
                    </div>

                    <div className="relative">
                      {HOURS.map(h => (
                        <div key={h} className="border-b border-slate-100" style={{ height: CELL_HEIGHT }}></div>
                      ))}

                      {today && isCurrentWeek && nowHour >= START_HOUR && nowHour <= END_HOUR && (
                        <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: nowTop }}>
                          <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                          <div className="flex-1 h-0.5 bg-red-500"></div>
                        </div>
                      )}

                      {dayJobs.map((job: any) => (
                        <JobEvent key={job.id} job={job} />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}