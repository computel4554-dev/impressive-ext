import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendSMS, jobRescheduledMessage, jobAssignedMessage } from "@/lib/sms"
import { syncJobToCalendar } from "@/lib/google-calendar"
import { requireRole } from "@/lib/api-auth"

async function createFollowUpJob(
  supabase: any,
  currentJob: any,
  daysAhead: number,
  serviceType: string,
  notes: string
) {
  try {
    const followUpDate = new Date(currentJob.scheduled_at || new Date())
    followUpDate.setDate(followUpDate.getDate() + daysAhead)
    followUpDate.setHours(8, 0, 0, 0)

    const { data: newJob } = await supabase.from("jobs").insert({
      customer_id: currentJob.customer_id,
      property_id: currentJob.property_id,
      technician_id: currentJob.technician_id,
      service_type: serviceType,
      status: "scheduled",
      priority: "normal",
      scheduled_at: followUpDate.toISOString(),
      estimated_duration_min: 60,
      office_notes: notes,
    }).select("id,job_number").single()

    if (newJob) {
      // Sync to Google Calendar
      const customerName = currentJob.customers?.name || ""
      const address = currentJob.customer_properties?.address || ""
      const techName = currentJob.technician?.users?.full_name

      await syncJobToCalendar({
        id: newJob.id,
        job_number: newJob.job_number,
        service_type: serviceType,
        scheduled_at: followUpDate.toISOString(),
        estimated_duration_min: 60,
        office_notes: notes,
        customer_name: customerName,
        address,
        technician_name: techName,
      })
    }

    return newJob
  } catch (err) {
    console.error("Follow-up job creation error:", err)
    return null
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner","dispatcher","technician"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { status, technician_id, office_notes, scheduled_at, estimated_duration_min, technician_notes, service_type, amount_collected } = body
        if (status === "completed" && (auth as any).profile?.role === "technician") {
      const { count } = await supabase
        .from("job_materials")
        .select("id", { count: "exact", head: true })
        .eq("job_id", params.id)
      if (!count) {
        return NextResponse.json({ error: "Materials required before completing this job" }, { status: 400 })
      }
    }
    const { data: currentJob } = await supabase
      .from("jobs")
      .select("status, technician_id, scheduled_at, job_number, gcal_event_id, service_type, customer_id, property_id, customers(name), customer_properties(address), technician:technicians(users(full_name))")
      .eq("id", params.id)
      .single()

    const previousStatus = currentJob?.status
        const updateData: any = {}
    if (status !== undefined) updateData.status = status
    if ("technician_id" in body) updateData.technician_id = technician_id || null
    if (office_notes !== undefined) updateData.office_notes = office_notes
    if (scheduled_at) updateData.scheduled_at = scheduled_at
    if (estimated_duration_min) updateData.estimated_duration_min = parseInt(estimated_duration_min)
    if (technician_notes) updateData.technician_notes = technician_notes
    if (service_type) updateData.service_type = service_type 
    if (amount_collected !== undefined) updateData.amount_collected = amount_collected
    if (body.service_types?.length > 0) updateData.service_types = body.service_types
    const { error } = await supabase
      .from("jobs")
      .update(updateData)
      .eq("id", params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const finalServiceType = service_type || currentJob?.service_type

    // ── AUTO FOLLOW-UP JOBS ──────────────────────────────────
    if (status === "completed" && previousStatus !== "completed") {
  // Check if follow-up already exists to avoid duplicates
  const followUpDateRodents = new Date(currentJob?.scheduled_at || new Date())
  followUpDateRodents.setDate(followUpDateRodents.getDate() + 4)
  const followUpDatePest = new Date(currentJob?.scheduled_at || new Date())
  followUpDatePest.setDate(followUpDatePest.getDate() + 180)

  if (finalServiceType === "rodents") {
    // Check if follow-up already exists
    const { data: existing } = await supabase
      .from("jobs")
      .select("id")
      .eq("customer_id", currentJob?.customer_id)
      .eq("service_type", "rodents")
      .gte("scheduled_at", new Date(currentJob?.scheduled_at || new Date()).toISOString())
      .neq("id", params.id)
      .limit(1)

    if (!existing || existing.length === 0) {
      await createFollowUpJob(
        supabase,
        { ...currentJob, technician_id: technician_id || currentJob?.technician_id },
        4,
        "rodents",
        `Auto follow-up from job ${currentJob?.job_number}. Check rodent bait stations and activity.`
      )
    }
  }

  if (finalServiceType === "pest_control") {
    // Check if follow-up already exists
    const sixMonthsLater = new Date(currentJob?.scheduled_at || new Date())
    sixMonthsLater.setDate(sixMonthsLater.getDate() + 160)
    const { data: existing } = await supabase
      .from("jobs")
      .select("id")
      .eq("customer_id", currentJob?.customer_id)
      .eq("service_type", "pest_control")
      .gte("scheduled_at", sixMonthsLater.toISOString())
      .neq("id", params.id)
      .limit(1)

    if (!existing || existing.length === 0) {
      await createFollowUpJob(
        supabase,
        { ...currentJob, technician_id: technician_id || currentJob?.technician_id },
        180,
        "pest_control",
        `6-month follow-up from job ${currentJob?.job_number}. Semi-annual pest control service.`
      )
    }
  }
}

    // ── GOOGLE CALENDAR SYNC ─────────────────────────────────
    const newScheduledAt = scheduled_at || currentJob?.scheduled_at
    if (newScheduledAt) {
      const { data: techData } = technician_id ? await supabase
        .from("technicians")
        .select("users(full_name)")
        .eq("id", technician_id)
        .single() : { data: null }

      const customerName = (currentJob?.customers as any)?.name || ""
      const address = (currentJob?.customer_properties as any)?.address || ""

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

    // ── SMS NOTIFICATIONS ────────────────────────────────────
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
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner","dispatcher"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    await supabase.from("attachments").delete().eq("job_id", params.id)
    await supabase.from("job_materials").delete().eq("job_id", params.id)
    const { error } = await supabase.from("jobs").delete().eq("id", params.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}






