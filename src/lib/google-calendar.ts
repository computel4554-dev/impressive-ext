import { createAdminClient } from "./supabase/admin"

const serviceColors: Record<string, string> = {
  pest_control:        "9",  // Blue
  termite_inspection:  "10", // Green
  wood_repair:         "6",  // Tangerine
  respray:             "3",  // Grape
  roaches:             "7",  // Peacock
  bees:                "5",  // Banana
  complaint:           "11", // Tomato
  reminders:           "4",  // Flamingo
  property_management: "8",  // Graphite
  rodents:             "2",  // Sage
}

async function getValidToken(): Promise<string | null> {
  const supabase = createAdminClient()
  const { data } = await supabase
    .from("google_tokens")
    .select("*")
    .eq("id", "00000000-0000-0000-0000-000000000001")
    .single()

  if (!data) return null

  // If token is still valid
  if (data.expiry_date && data.expiry_date > Date.now() + 60000) {
    return data.access_token
  }

  // Refresh token
  if (!data.refresh_token) return null

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: data.refresh_token,
      grant_type: "refresh_token",
    }),
  })

  const tokens = await res.json()
  if (!res.ok) return null

  await supabase.from("google_tokens").update({
    access_token: tokens.access_token,
    expiry_date: Date.now() + tokens.expires_in * 1000,
    updated_at: new Date().toISOString(),
  }).eq("id", "00000000-0000-0000-0000-000000000001")

  return tokens.access_token
}

export async function syncJobToCalendar(job: {
  id: string
  job_number: string
  service_type: string
  scheduled_at: string
  estimated_duration_min: number
  office_notes?: string
  gcal_event_id?: string
  customer_name: string
  address?: string
  technician_name?: string
}) {
  try {
    const token = await getValidToken()
    if (!token) return null

    const start = new Date(job.scheduled_at)
    const end = new Date(start.getTime() + (job.estimated_duration_min || 60) * 60000)

    const serviceLabel = job.service_type?.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())

    const event = {
      summary: `${job.customer_name} - ${serviceLabel}`,
      description: [
        `Job #: ${job.job_number}`,
        job.technician_name ? `Technician: ${job.technician_name}` : "",
        job.office_notes ? `Notes: ${job.office_notes}` : "",
      ].filter(Boolean).join("\n"),
      location: job.address || "",
      start: { dateTime: start.toISOString(), timeZone: "America/Los_Angeles" },
      end: { dateTime: end.toISOString(), timeZone: "America/Los_Angeles" },
      colorId: serviceColors[job.service_type] || "9",
    }

    const calendarId = "primary"

    // Update existing event or create new one
    if (job.gcal_event_id) {
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${job.gcal_event_id}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(event),
        }
      )
      if (res.ok) {
        const data = await res.json()
        return data.id
      }
    }

    // Create new event
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      }
    )

    if (!res.ok) return null
    const data = await res.json()
    return data.id
  } catch (err) {
    console.error("Google Calendar sync error:", err)
    return null
  }
}

export async function deleteCalendarEvent(gcalEventId: string) {
  try {
    const token = await getValidToken()
    if (!token) return

    await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${gcalEventId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    )
  } catch (err) {
    console.error("Google Calendar delete error:", err)
  }
}