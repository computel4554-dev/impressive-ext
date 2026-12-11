import { createClient } from "@/lib/supabase/server"
import { serviceLabels, serviceColors, serviceEmojis } from "@/lib/service-config"
import { holidayName } from "@/lib/us-holidays"

const DAYS_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const TZ = "America/Los_Angeles"
const START_HOUR = 6
const END_HOUR = 20
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => i + START_HOUR)
const CELL_HEIGHT = 56
const ALL_DAY_THRESHOLD = 480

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

function isSameDay(isoString: string, pacificDateStr: string) {
  return new Date(isoString).toLocaleDateString("en-CA", { timeZone: TZ }) === pacificDateStr
}

function getPacificDateStr(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: TZ })
}

function getPacificDayBounds(pacificDateStr: string, now: Date) {
  const utcH = now.getUTCHours()
  const ptH = parseInt(now.toLocaleTimeString("en-US", {
    timeZone: TZ, hour: "numeric", hour12: false
  }))
  const offsetH = (utcH - ptH + 24) % 24
  const start = new Date(pacificDateStr + "T00:00:00Z")
  start.setUTCHours(offsetH, 0, 0, 0)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1)
  return { start, end }
}

function formatDayLabel(pacificDateStr: string) {
  const d = new Date(pacificDateStr + "T12:00:00Z")
  return d.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: TZ
  })
}

// Google Calendar-style overlap layout
function layoutEvents(events: any[]) {
  if (events.length === 0) return []
  
  const sorted = [...events].sort((a, b) => 
    new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
  )

  // Assign columns to overlapping events
  const columns: any[][] = []
  const eventLayouts: { event: any, col: number, totalCols: number }[] = []

  for (const event of sorted) {
    const startMin = getLocalHour(event.scheduled_at) * 60 + getLocalMinute(event.scheduled_at)
    const endMin = startMin + (event.estimated_duration_min || 60)

    // Find first column where event doesn't overlap
    let placed = false
    for (let col = 0; col < columns.length; col++) {
      const lastInCol = columns[col][columns[col].length - 1]
      const lastStart = getLocalHour(lastInCol.scheduled_at) * 60 + getLocalMinute(lastInCol.scheduled_at)
      const lastEnd = lastStart + (lastInCol.estimated_duration_min || 60)
      if (startMin >= lastEnd) {
        columns[col].push(event)
        eventLayouts.push({ event, col, totalCols: 0 })
        placed = true
        break
      }
    }
    if (!placed) {
      columns.push([event])
      eventLayouts.push({ event, col: columns.length - 1, totalCols: 0 })
    }
  }

  // Calculate total overlapping columns for each event
  return eventLayouts.map(layout => {
    const startMin = getLocalHour(layout.event.scheduled_at) * 60 + getLocalMinute(layout.event.scheduled_at)
    const endMin = startMin + (layout.event.estimated_duration_min || 60)
    
    // Count how many columns overlap with this event's time range
    let maxCol = layout.col
    for (const other of eventLayouts) {
      const otherStart = getLocalHour(other.event.scheduled_at) * 60 + getLocalMinute(other.event.scheduled_at)
      const otherEnd = otherStart + (other.event.estimated_duration_min || 60)
      if (otherStart < endMin && otherEnd > startMin) {
        maxCol = Math.max(maxCol, other.col)
      }
    }
    return { ...layout, totalCols: maxCol + 1 }
  })
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { week?: string, view?: string, day?: string }
}) {
  const supabase = await createClient()
  const weekOffset = parseInt(searchParams.week || "0")
  const viewMode = searchParams.view || "week"
  const dayOffset = parseInt(searchParams.day || "0")

  const now = new Date()
  const todayPacific = getPacificDateStr(now)

  const targetDate = new Date(now)
  targetDate.setDate(targetDate.getDate() + dayOffset)
  const targetPacific = getPacificDateStr(targetDate)
  const { start: dayStart, end: dayEnd } = getPacificDayBounds(targetPacific, now)

  const nowPTHour = getLocalHour(now.toISOString())
  const nowPTMinute = parseInt(now.toLocaleTimeString("en-US", {
    timeZone: TZ, minute: "2-digit", hour12: false
  }))
  const nowTop = ((nowPTHour - START_HOUR) * CELL_HEIGHT) + (nowPTMinute / 60 * CELL_HEIGHT)

  const ptDayName = now.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" })
  const ptDayOfWeek = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(ptDayName)

  const { start: weekStartBase } = getPacificDayBounds(todayPacific, now)
  const weekStartPacific = new Date(weekStartBase)
  weekStartPacific.setDate(weekStartPacific.getDate() - ptDayOfWeek + weekOffset * 7)
  const weekEndPacific = new Date(weekStartPacific)
  weekEndPacific.setDate(weekStartPacific.getDate() + 7)

  const queryFrom = viewMode === "day" ? dayStart.toISOString() : weekStartPacific.toISOString()
  const queryTo = viewMode === "day" ? dayEnd.toISOString() : weekEndPacific.toISOString()

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,service_types,scheduled_at,estimated_duration_min,customers(name),customer_properties(city),technicians(users(full_name))")
    .gte("scheduled_at", queryFrom)
    .lte("scheduled_at", queryTo)
    .neq("status", "cancelled")
    .order("scheduled_at")

  const list = jobs || []

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStartPacific)
    d.setDate(weekStartPacific.getDate() + i)
    return getPacificDateStr(d)
  })

  const isCurrentWeek = weekOffset === 0
  const prevWeek = weekOffset - 1
  const nextWeek = weekOffset + 1
  const prevDay = dayOffset - 1
  const nextDay = dayOffset + 1
  const isToday = targetPacific === todayPacific

  const ws = new Date(weekStartPacific)
  const we = new Date(weekStartPacific)
  we.setDate(we.getDate() + 6)
  const rangeLabel = ws.getMonth() === we.getMonth()
    ? `${MONTHS[ws.getMonth()]} ${ws.getDate()} – ${we.getDate()}, ${we.getFullYear()}`
    : `${MONTHS[ws.getMonth()]} ${ws.getDate()} – ${MONTHS[we.getMonth()]} ${we.getDate()}, ${we.getFullYear()}`

  function renderJobEvent(job: any, col: number, totalCols: number, fullWidth = false) {
    const isAllDay = (job.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD
    if (isAllDay) return null

    const hour = getLocalHour(job.scheduled_at)
    const minute = getLocalMinute(job.scheduled_at)
    const duration = job.estimated_duration_min || 60
    const top = ((hour - START_HOUR) * CELL_HEIGHT) + (minute / 60 * CELL_HEIGHT)
    const height = Math.max(duration / 60 * CELL_HEIGHT, 22)
    const color = serviceColors[job.service_type] || "#6B7280"
    const emoji = job.service_types?.length > 1
      ? job.service_types.slice(0, 2).map((s: string) => serviceEmojis[s] || "").join("")
      : (serviceEmojis[job.service_type] || "📋")

    const widthPct = fullWidth ? 100 : (100 / totalCols)
    const leftPct = fullWidth ? 0 : (col * widthPct)
    const GAP = 2

    return (
      <a key={job.id} href={"/jobs/" + job.id}
        className="absolute rounded-md px-1.5 py-0.5 text-white overflow-hidden hover:opacity-90 transition-opacity cursor-pointer z-10"
        style={{
          top,
          height,
          left: fullWidth ? GAP : `calc(${leftPct}% + ${GAP}px)`,
          width: fullWidth ? `calc(100% - ${GAP * 2}px)` : `calc(${widthPct}% - ${GAP * 2}px)`,
          background: color,
        }}>
        <p className="text-xs font-bold leading-tight truncate">
          {emoji} {(job.customers as any)?.name || "Unknown"}
        </p>
        {height > 32 && (
          <p className="text-xs opacity-85 truncate leading-tight">
            {formatTime(job.scheduled_at)}{(job.customer_properties as any)?.city ? " · " + (job.customer_properties as any).city : ""} · {(job.service_types?.length ? job.service_types : [job.service_type]).map((s: string) => serviceLabels[s] || s).join(", ")}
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
    const d = Math.round((job.estimated_duration_min || 480) / 240) / 2 // PATCH:fumigation-rules-v2
    const svcList: string[] = job.service_types?.length ? job.service_types : (job.service_type ? [job.service_type] : []) // PATCH:schedule-allday-service-v1
    const svcLabel = svcList.map((s: string) => serviceLabels[s] || s).join(", ")
    return (
      <a href={"/jobs/" + job.id}
        className="block rounded-md px-2 py-1 text-white text-xs font-semibold truncate hover:opacity-90 mb-1"
        title={[(job.customers as any)?.name, svcLabel, (job.customer_properties as any)?.city].filter(Boolean).join(" · ")}
        style={{ background: color }}>
        {emoji} {(job.customers as any)?.name}{svcLabel ? " · " + svcLabel : ""}{(job.customer_properties as any)?.city ? " · " + (job.customer_properties as any).city : ""} · {d}d
      </a>
    )
  }

  const dayJobsRaw = list.filter(j => j.scheduled_at && isSameDay(j.scheduled_at, targetPacific))
  const dayJobsAllDay = dayJobsRaw.filter(j => (j.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD)
  const dayJobsTimed = dayJobsRaw.filter(j => (j.estimated_duration_min || 60) < ALL_DAY_THRESHOLD)
  const dayJobsLayout = layoutEvents(dayJobsTimed)

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-white shrink-0 flex-wrap">
        <a href="/jobs/new"
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white shrink-0"
          style={{ background: "#1A56E8" }}>
          + New Job
        </a>
        <a href="?view=day&day=0"
          className={"px-4 py-2 rounded-lg border text-sm font-semibold transition-colors " + (viewMode === "day" && isToday ? "text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50")}
          style={{ background: viewMode === "day" && isToday ? "#1A56E8" : undefined }}>
          Today
        </a>
        <a href="?view=week&week=0"
          className={"px-4 py-2 rounded-lg border text-sm font-semibold transition-colors " + (viewMode === "week" ? "text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50")}
          style={{ background: viewMode === "week" ? "#1A56E8" : undefined }}>
          Week
        </a>
        <div className="flex items-center gap-1">
          {viewMode === "day" ? (
            <>
              <a href={"?view=day&day=" + prevDay}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">‹</a>
              <a href={"?view=day&day=" + nextDay}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">›</a>
            </>
          ) : (
            <>
              <a href={"?view=week&week=" + prevWeek}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">‹</a>
              <a href={"?view=week&week=" + nextWeek}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">›</a>
            </>
          )}
        </div>
        <h2 className="text-base font-semibold text-slate-800">
          {viewMode === "day" ? formatDayLabel(targetPacific) : rangeLabel}
        </h2>
        <div className="ml-auto text-sm text-slate-400">
          {viewMode === "day"
            ? `${dayJobsRaw.length} job${dayJobsRaw.length !== 1 ? "s" : ""}`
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
            <div className={"h-12 border-b border-slate-200 flex flex-col items-center justify-center sticky top-0 z-10 " + (isToday ? "bg-blue-50" : "bg-white")}>
              <p className={"text-xs font-semibold uppercase tracking-wide " + (isToday ? "text-blue-600" : "text-slate-400")}>
                {new Date(targetPacific + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: TZ })}
              </p>
              <div className={"w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold " + (isToday ? "bg-blue-600 text-white" : "text-slate-700")}>
                {parseInt(targetPacific.split("-")[2])}
              </div>
            </div>

            {holidayName(targetPacific) && (
              <div className="px-2 py-1 bg-red-50 border-b border-red-100 text-xs font-semibold text-red-700 truncate" title={holidayName(targetPacific) || ""}>
                US Holiday: {holidayName(targetPacific)}
              </div>
            )}

            {dayJobsAllDay.length > 0 && (
              <div className="border-b border-slate-200 bg-slate-50 px-2 py-1.5">
                <p className="text-xs text-slate-400 mb-1">All day</p>
                {dayJobsAllDay.map(job => <AllDayBlock key={job.id} job={job} />)}
              </div>
            )}

            <div className="relative">
              {HOURS.map(h => (
                <div key={h} className="border-b border-slate-100" style={{ height: CELL_HEIGHT }}></div>
              ))}
              {isToday && nowPTHour >= START_HOUR && nowPTHour <= END_HOUR && (
                <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: nowTop }}>
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                  <div className="flex-1 h-0.5 bg-red-500"></div>
                </div>
              )}
              {dayJobsLayout.map(({ event, col, totalCols }) =>
  renderJobEvent(event, col, totalCols, false)
)}
                
              
            </div>

            {dayJobsRaw.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-300">
                <p className="text-lg font-semibold">No jobs scheduled</p>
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
                const isDayToday = dayStr === todayPacific
                const rawJobs = list.filter(j => j.scheduled_at && isSameDay(j.scheduled_at, dayStr))
                const allDayJobs = rawJobs.filter(j => (j.estimated_duration_min || 60) >= ALL_DAY_THRESHOLD)
                const timedJobs = rawJobs.filter(j => (j.estimated_duration_min || 60) < ALL_DAY_THRESHOLD)
                const layouted = layoutEvents(timedJobs)
                const dayNum = parseInt(dayStr.split("-")[2])
                const dayName = DAYS_SHORT[new Date(dayStr + "T12:00:00Z").getUTCDay()]

                return (
                  <div key={i} className="flex-1 min-w-0 border-r border-slate-200 last:border-0">
                    <a href={"?view=day&day=" + (i - ptDayOfWeek + weekOffset * 7)}
                      className={"h-12 border-b border-slate-200 flex flex-col items-center justify-center sticky top-0 z-10 cursor-pointer hover:bg-slate-50 transition-colors " + (isDayToday ? "bg-blue-50" : "bg-white")}>
                      <p className={"text-xs font-semibold uppercase tracking-wide " + (isDayToday ? "text-blue-600" : "text-slate-400")}>
                        {dayName}
                      </p>
                      <div className={"w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold " + (isDayToday ? "bg-blue-600 text-white" : "text-slate-700")}>
                        {dayNum}
                      </div>
                    </a>

                    {holidayName(dayStr) && (
                      <div className="px-1 py-0.5 bg-red-50 border-b border-red-100 text-[10px] leading-tight font-semibold text-red-700 truncate" title={holidayName(dayStr) || ""}>
                        {holidayName(dayStr)}
                      </div>
                    )}

                    {allDayJobs.length > 0 && (
                      <div className="border-b border-slate-200 bg-slate-50 px-1 py-1">
                        {allDayJobs.map(job => <AllDayBlock key={job.id} job={job} />)}
                      </div>
                    )}

                    <div className="relative">
                      {HOURS.map(h => (
                        <div key={h} className="border-b border-slate-100" style={{ height: CELL_HEIGHT }}></div>
                      ))}
                      {isDayToday && isCurrentWeek && nowPTHour >= START_HOUR && nowPTHour <= END_HOUR && (
                        <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: nowTop }}>
                          <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                          <div className="flex-1 h-0.5 bg-red-500"></div>
                        </div>
                      )}
                      {layouted.map(({ event, col, totalCols }) =>
                        renderJobEvent(event, col, totalCols, false)
                      )}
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
