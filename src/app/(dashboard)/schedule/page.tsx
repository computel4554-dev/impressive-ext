import { createClient } from "@/lib/supabase/server"
import { serviceLabels, serviceColors, serviceEmojis } from "@/lib/service-config"

const DAYS_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const TZ = "America/Los_Angeles"
const START_HOUR = 6
const END_HOUR = 20
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => i + START_HOUR)
const CELL_HEIGHT = 56
const ALL_DAY_THRESHOLD = 480 // 8+ hours = all day event

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", timeZone: TZ
  })
}

function getLocalHour(isoString: string) {
  const h = new Date(isoString).toLocaleTimeString("en-US", {
    hour: "numeric", hour12: false, timeZone: TZ
  })
  return parseInt(h)
}

function getLocalMinute(isoString: string) {
  return new Date(isoString).getMinutes()
}

function isSameDay(isoString: string, pacificDateStr: string) {
  return new Date(isoString).toLocaleDateString("en-CA", { timeZone: TZ }) === pacificDateStr
}

function getPacificDateStr(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: TZ })
}

function getPacificDayBounds(pacificDateStr: string, now: Date) {
  // Get current UTC offset for Pacific time
  const utcH = now.getUTCHours()
  const ptH = parseInt(now.toLocaleTimeString("en-US", {
    timeZone: TZ, hour: "numeric", hour12: false
  }))
  const offsetH = (utcH - ptH + 24) % 24

  const start = new Date(`${pacificDateStr}T00:00:00Z`)
  start.setUTCHours(offsetH, 0, 0, 0)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1)
  return { start, end }
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { week?: string, view?: string }
}) {
  const supabase = await createClient()
  const weekOffset = parseInt(searchParams.week || "0")
  const viewMode = searchParams.view || "week"

  const now = new Date()

  // Get today in Pacific
  const todayPacific = getPacificDateStr(now)
  const { start: todayStart, end: todayEnd } = getPacificDayBounds(todayPacific, now)

  // Get current Pacific hour/minute for time line
  const nowPTHour = getLocalHour(now.toISOString())
  const nowPTMinute = parseInt(now.toLocaleTimeString("en-US", {
    timeZone: TZ, minute: "2-digit", hour12: false
  }))
  const nowTop = ((nowPTHour - START_HOUR) * CELL_HEIGHT) + (nowPTMinute / 60 * CELL_HEIGHT)

  // Get Pacific day of week (0=Sun)
  const ptDayOfWeek = parseInt(now.toLocaleDateString("en-US", {
    timeZone: TZ, weekday: "short"
  }) === "Sun" ? "0" :
    now.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }) === "Mon" ? "1" :
    now.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }) === "Tue" ? "2" :
    now.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }) === "Wed" ? "3" :
    now.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }) === "Thu" ? "4" :
    now.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }) === "Fri" ? "5" : "6")

  // Calculate week start in Pacific
  const weekStartPacific = new Date(todayStart)
  weekStartPacific.setDate(weekStartPacific.getDate() - ptDayOfWeek + weekOffset * 7)
  const weekEndPacific = new Date(weekStartPacific)
  weekEndPacific.setDate(weekStartPacific.getDate() + 7)

  const queryFrom = viewMode === "day" ? todayStart.toISOString() : weekStartPacific.toISOString()
  const queryTo = viewMode === "day" ? todayEnd.toISOString() : weekEndPacific.toISOString()

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,service_types,scheduled_at,estimated_duration_min,customers(name),technicians(users(full_name))")
    .gte("scheduled_at", queryFrom)
    .lte("scheduled_at", queryTo)
    .neq("status", "cancelled")
    .order("scheduled_at")

  const list = jobs || []

  // Generate week days
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStartPacific)
    d.setDate(weekStartPacific.getDate() + i)
    return getPacificDateStr(d)
  })

  const isCurrentWeek = weekOffset === 0

  // Week label
  const ws = new Date(weekStartPacific)
  const we = new Date(weekStartPacific)
  we.setDate(we.getDate() + 6)
  const rangeLabel = ws.getMonth() === we.getMonth()
    ? `${MONTHS[ws.getMonth()]} ${ws.getDate()} – ${we.getDate()}, ${we.getFullYear()}`
    : `${MONTHS[ws.getMonth()]} ${ws.getDate()} – ${MONTHS[we.getMonth()]} ${we.getDate()}, ${we.getFullYear()}`

  const todayLabel = now.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: TZ
  })

  const todayJobs = list.filter(j => j.scheduled_at && isSameDay(j.scheduled_at, todayPacific))
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())

  const prevWeek = weekOffset - 1
  const nextWeek = weekOffset + 1

  function JobBlock({ job, fullWidth = false }: { job: any, fullWidth?: boolean }) {
    const isAllDay = (job.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD
    if (isAllDay) return null // handled separately

    const hour = getLocalHour(job.scheduled_at)
    const minute = getLocalMinute(job.scheduled_at)
    const duration = job.estimated_duration_min || 60
    const top = ((hour - START_HOUR) * CELL_HEIGHT) + (minute / 60 * CELL_HEIGHT)
    const height = Math.max(duration / 60 * CELL_HEIGHT, 22)
    const color = serviceColors[job.service_type] || "#6B7280"
    const emoji = job.service_types?.length > 1
      ? job.service_types.slice(0, 2).map((s: string) => serviceEmojis[s] || "").join("")
      : (serviceEmojis[job.service_type] || "📋")

    return (
      <a href={"/jobs/" + job.id}
        className="absolute rounded-md px-1.5 py-0.5 text-white overflow-hidden hover:opacity-90 transition-opacity cursor-pointer z-10"
        style={{ top, height, left: fullWidth ? 4 : 2, right: fullWidth ? 4 : 2, background: color }}>
        <p className="text-xs font-bold leading-tight truncate">
          {emoji} {(job.customers as any)?.name || "Unknown"}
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

  function AllDayBlock({ job }: { job: any }) {
    const color = serviceColors[job.service_type] || "#6B7280"
    const emoji = serviceEmojis[job.service_type] || "📋"
    const days = Math.round((job.estimated_duration_min || 480) / 480)
    return (
      <a href={"/jobs/" + job.id}
        className="block rounded-md px-2 py-1 text-white text-xs font-semibold truncate hover:opacity-90 mb-1"
        style={{ background: color }}>
        {emoji} {(job.customers as any)?.name} · {days}d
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
        <a href="?view=day"
          className={"px-4 py-2 rounded-lg border text-sm font-semibold transition-colors " + (viewMode === "day" ? "text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50")}
          style={{ background: viewMode === "day" ? "#1A56E8" : undefined }}>
          Today
        </a>
        <a href="?view=week&week=0"
          className={"px-4 py-2 rounded-lg border text-sm font-semibold transition-colors " + (viewMode === "week" ? "text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50")}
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
          <div className="flex-1 overflow-auto">
            <div className="h-12 border-b border-slate-200 bg-blue-50 flex flex-col items-center justify-center sticky top-0 z-10">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                {now.toLocaleDateString("en-US", { weekday: "short", timeZone: TZ })}
              </p>
              <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white">
                {now.toLocaleDateString("en-US", { day: "numeric", timeZone: TZ })}
              </div>
            </div>

            {/* All day events */}
            {todayJobs.filter(j => (j.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD).length > 0 && (
              <div className="border-b border-slate-200 bg-slate-50 px-2 py-1.5">
                <p className="text-xs text-slate-400 mb-1">All day</p>
                {todayJobs.filter(j => (j.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD).map(job => (
                  <AllDayBlock key={job.id} job={job} />
                ))}
              </div>
            )}

            <div className="relative">
              {HOURS.map(h => (
                <div key={h} className="border-b border-slate-100" style={{ height: CELL_HEIGHT }}></div>
              ))}
              {nowPTHour >= START_HOUR && nowPTHour <= END_HOUR && (
                <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: nowTop }}>
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                  <div className="flex-1 h-0.5 bg-red-500"></div>
                </div>
              )}
              {todayJobs.map(job => <JobBlock key={job.id} job={job} fullWidth={true} />)}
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
          <div className="flex-1 overflow-auto">
            <div className="flex min-w-0" style={{ minWidth: 600 }}>
              {days.map((dayStr, i) => {
                const isToday = dayStr === todayPacific
                const dayJobs = list
                  .filter(j => j.scheduled_at && isSameDay(j.scheduled_at, dayStr))
                  .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
                const allDayJobs = dayJobs.filter(j => (j.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD)
                const timedJobs = dayJobs.filter(j => (j.estimated_duration_min || 60) < ALL_DAY_THRESHOLD)
                const dayNum = parseInt(dayStr.split("-")[2])
                const dayName = DAYS_SHORT[new Date(dayStr + "T12:00:00Z").getUTCDay()]

                return (
                  <div key={i} className="flex-1 min-w-0 border-r border-slate-200 last:border-0">
                    <div className={"h-12 border-b border-slate-200 flex flex-col items-center justify-center sticky top-0 z-10 " + (isToday ? "bg-blue-50" : "bg-white")}>
                      <p className={"text-xs font-semibold uppercase tracking-wide " + (isToday ? "text-blue-600" : "text-slate-400")}>
                        {dayName}
                      </p>
                      <div className={"w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold " + (isToday ? "bg-blue-600 text-white" : "text-slate-700")}>
                        {dayNum}
                      </div>
                    </div>

                    {/* All day events row */}
                    {allDayJobs.length > 0 && (
                      <div className="border-b border-slate-200 bg-slate-50 px-1 py-1">
                        {allDayJobs.map(job => (
                          <AllDayBlock key={job.id} job={job} />
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      {HOURS.map(h => (
                        <div key={h} className="border-b border-slate-100" style={{ height: CELL_HEIGHT }}></div>
                      ))}
                      {isToday && isCurrentWeek && nowPTHour >= START_HOUR && nowPTHour <= END_HOUR && (
                        <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: nowTop }}>
                          <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                          <div className="flex-1 h-0.5 bg-red-500"></div>
                        </div>
                      )}
                      {timedJobs.map(job => <JobBlock key={job.id} job={job} />)}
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
