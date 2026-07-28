import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendSMS, jobRescheduledMessage, jobAssignedMessage } from "@/lib/sms"
import { syncJobToCalendar } from "@/lib/google-calendar"

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { status, technician_id, office_notes, scheduled_at, estimated_duration_min, technician_notes, service_type } = body

    const { data: currentJob } = await supabase
      .from("jobs")
      .select("technician_id, scheduled_at, job_number, gcal_event_id, service_type, customers(name), customer_properties(address)")
      .eq("id", params.id)
      .single()

    const updateData: any = { status, technician_id: technician_id || null, office_notes }
    if (scheduled_at) updateData.scheduled_at = scheduled_at
    if (estimated_duration_min) updateData.estimated_duration_min = parseInt(estimated_duration_min)
    if (technician_notes) updateData.technician_notes = technician_notes
    if (service_type) updateData.service_type = service_type

    const { error } = await supabase
      .from("jobs")
      .update(updateData)
      .eq("id", params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Sync to Google Calendar
    const newScheduledAt = scheduled_at || currentJob?.scheduled_at
    if (newScheduledAt) {
      const { data: techData } = technician_id ? await supabase
        .from("technicians")
        .select("users(full_name)")
        .eq("id", technician_id)
        .single() : { data: null }

      const customerName = (currentJob?.customers as any)?.name || ""
      const address = (currentJob?.customer_properties as any)?.address || ""
      const finalServiceType = service_type || currentJob?.service_type || "pest_control"

      const gcalEventId = await syncJobToCalendar({
        id: params.id,
        job_number: currentJob?.job_number || "",
        service_type: finalServiceType,
        scheduled_at: newScheduledAt,
        estimated_duration_min: estimated_duration_min || 60,
        office_notes,
        gcal_event_id: currentJob?.gcal_event_id || undefined,
        customer_name: customerName,
        address,
        technician_name: (techData?.users as any)?.full_name,
      })

      if (gcalEventId && gcalEventId !== currentJob?.gcal_event_id) {
        await supabase.from("jobs")
          .update({ gcal_event_id: gcalEventId })
          .eq("id", params.id)
      }
    }

    // SMS notifications
    if (technician_id && scheduled_at) {
      const { data: tech } = await supabase
        .from("technicians")
        .select("users(full_name, phone)")
        .eq("id", technician_id)
        .single()

      const techUser = (tech?.users as any)
      if (techUser?.phone) {
        const dateStr = new Date(scheduled_at).toLocaleDateString("en-US",
          { weekday: "long", month: "long", day: "numeric", timeZone: "America/Los_Angeles" })
        const timeStr = new Date(scheduled_at).toLocaleTimeString("en-US",
          { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" })
        const customerName = (currentJob?.customers as any)?.name || ""
        const address = (currentJob?.customer_properties as any)?.address || ""
        const jobNumber = currentJob?.job_number || ""

        if (technician_id !== currentJob?.technician_id) {
          await sendSMS(techUser.phone, jobAssignedMessage(jobNumber, customerName, dateStr, timeStr, address))
        } else if (scheduled_at !== currentJob?.scheduled_at) {
          await sendSMS(techUser.phone, jobRescheduledMessage(jobNumber, customerName, dateStr, timeStr))
        }
      }
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
