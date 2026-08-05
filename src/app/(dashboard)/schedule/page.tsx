import { createClient } from "@/lib/supabase/server"
import { serviceLabels, serviceColors, serviceEmojis } from "@/lib/service-config"

const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const TZ = "America/Los_Angeles"
const HOURS = Array.from({ length: 13 }, (_, i) => i + 7) // 7 AM to 7 PM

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
  const d = new Date(isoString)
  return d.toLocaleDateString("en-US", { timeZone: TZ }) ===
         date.toLocaleDateString("en-US", { timeZone: TZ })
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
    .select("id,job_number,status,service_type,scheduled_at,estimated_duration_min,customers(name),technicians(users(full_name))")
    .gte("scheduled_at", startOfWeek.toISOString())
    .lte("scheduled_at", endOfWeek.toISOString())
    .neq("status", "cancelled")
    .order("scheduled_at")

  const list = jobs || []

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    return d
  })

  const isToday = (date: Date) => {
    return date.toLocaleDateString("en-US", { timeZone: TZ }) ===
           new Date().toLocaleDateString("en-US", { timeZone: TZ })
  }

  const prevWeek = weekOffset - 1
  const nextWeek = weekOffset + 1
  const isCurrentWeek = weekOffset === 0

  const rangeLabel = startOfWeek.getMonth() === endOfWeek.getMonth()
    ? `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} – ${endOfWeek.getDate()}, ${endOfWeek.getFullYear()}`
    : `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} – ${MONTHS[endOfWeek.getMonth()]} ${endOfWeek.getDate()}, ${endOfWeek.getFullYear()}`

  const nowHour = parseInt(new Date().toLocaleTimeString("en-US", { hour: "numeric", hour12: false, timeZone: TZ }))
  const nowMinute = new Date().getMinutes()
  const nowTop = ((nowHour - 7) * 64) + (nowMinute / 60 * 64)

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-white shrink-0 flex-wrap">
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
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">‹</a>
          <a href={`?week=${nextWeek}`}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 text-xl font-bold">›</a>
        </div>
        <h2 className="text-base font-semibold text-slate-800">{rangeLabel}</h2>
        <div className="ml-auto text-sm text-slate-400">{list.length} job{list.length !== 1 ? "s" : ""}</div>
      </div>

      {/* Calendar grid */}
      <div className="flex flex-1 overflow-hidden">
        {/* Time column */}
        <div className="w-16 shrink-0 border-r border-slate-200 bg-white overflow-hidden">
          <div className="h-12 border-b border-slate-200"></div>
          {HOURS.map(h => (
            <div key={h} className="h-16 border-b border-slate-100 flex items-start justify-end pr-2 pt-1">
              <span className="text-xs text-slate-400">
                {h === 12 ? "12 PM" : h > 12 ? `${h-12} PM` : `${h} AM`}
              </span>
            </div>
          ))}
        </div>

        {/* Days columns */}
        <div className="flex-1 overflow-auto">
          <div className="flex min-w-0">
            {days.map((day, i) => {
              const today = isToday(day)
              const dayJobs = list.filter(j => j.scheduled_at && isSameDay(j.scheduled_at, day))

              return (
                <div key={i} className="flex-1 min-w-0 border-r border-slate-200 last:border-0">
                  {/* Day header */}
                  <div className={`h-12 border-b border-slate-200 flex flex-col items-center justify-center sticky top-0 z-10 ${today ? "bg-blue-50" : "bg-white"}`}>
                    <p className={`text-xs font-semibold uppercase tracking-wide ${today ? "text-blue-600" : "text-slate-400"}`}>
                      {DAYS[day.getDay()]}
                    </p>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${today ? "bg-blue-600 text-white" : "text-slate-700"}`}>
                      {day.getDate()}
                    </div>
                  </div>

                  {/* Hour rows */}
                  <div className="relative">
                    {HOURS.map(h => (
                      <div key={h} className="h-16 border-b border-slate-100"></div>
                    ))}

                    {/* Current time line */}
                    {today && isCurrentWeek && nowHour >= 7 && nowHour <= 19 && (
                      <div className="absolute left-0 right-0 z-20 flex items-center" style={{ top: nowTop }}>
                        <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shrink-0"></div>
                        <div className="flex-1 h-0.5 bg-red-500"></div>
                      </div>
                    )}

                    {/* Job events */}
                    {dayJobs.map((job: any) => {
                      const hour = getLocalHour(job.scheduled_at)
                      const minute = getLocalMinute(job.scheduled_at)
                      const duration = job.estimated_duration_min || 60
                      const top = ((hour - 7) * 64) + (minute / 60 * 64)
                      const height = Math.max(duration / 60 * 64, 28)
                      const color = serviceColors[job.service_type] || "#6B7280"
                      const emoji = serviceEmojis[job.service_type] || "📋"

                      return (
                        <a key={job.id} href={`/jobs/${job.id}`}
                          className="absolute left-1 right-1 rounded-lg px-2 py-1 text-white overflow-hidden hover:opacity-90 transition-opacity cursor-pointer z-10"
                          style={{
                            top,
                            height,
                            background: color,
                            boxShadow: `0 1px 4px ${color}60`,
                          }}>
                          <p className="text-xs font-bold leading-tight truncate">
                            {emoji} {(job.customers as any)?.name || "Unknown"}
                          </p>
                          {height > 40 && (
                            <p className="text-xs opacity-80 truncate">
                              {formatTime(job.scheduled_at)} · {serviceLabels[job.service_type] || job.service_type}
                            </p>
                          )}
                          {height > 56 && (job.technicians as any)?.users?.full_name && (
                            <p className="text-xs opacity-70 truncate">
                              {(job.technicians as any).users.full_name}
                            </p>
                          )}
                        </a>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}