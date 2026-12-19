import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendSMS, jobRescheduledMessage, jobAssignedMessage } from "@/lib/sms"
import { syncJobToCalendar } from "@/lib/google-calendar"
import { requireRole } from "@/lib/api-auth"
import { addDaysLA } from "@/lib/la-time"
import { ensureContractPmSchedule } from "@/lib/contract-pm"
async function createFollowUpJob(
  supabase: any,
  currentJob: any,
  daysAhead: number,
  serviceType: string,
  notes: string,
  baseDate?: Date
) {
  try {
    const base = baseDate || new Date(currentJob.scheduled_at || new Date())
    const followUpDate = addDaysLA(base, daysAhead, 8, 0)

    const { data: newJob, error } = await supabase.from("jobs").insert({
      customer_id: currentJob.customer_id,
      property_id: currentJob.property_id,
      technician_id: currentJob.technician_id,
      service_type: serviceType,
      service_types: [serviceType],
      status: "scheduled",
      priority: "normal",
      scheduled_at: followUpDate.toISOString(),
      estimated_duration_min: 60,
      office_notes: notes,
    }).select("id,job_number").single()

    if (error) console.error("Follow-up insert error:", error.message)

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
      .select("status, service_types, technician_id, scheduled_at, estimated_duration_min, job_number, gcal_event_id, service_type, customer_id, property_id, customers(name), customer_properties(address), technician:technicians(users(full_name))")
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
    if ("payment_method" in body) {
      const allowedMethods = ["cash", "check", "zelle", "card", "transfer", "invoice", "escrow", "other"]
      if (body.payment_method !== null && !allowedMethods.includes(body.payment_method)) {
        return NextResponse.json({ error: "Invalid payment method" }, { status: 400 })
      }
      updateData.payment_method = body.payment_method
    }
    if ("amount_paid" in body) {
      const ap = body.amount_paid === null || body.amount_paid === "" ? null : Number(body.amount_paid)
      if (ap !== null && (!Number.isFinite(ap) || ap < 0)) {
        return NextResponse.json({ error: "Invalid amount paid" }, { status: 400 })
      }
      updateData.amount_paid = ap
    }
    if ("paid_at" in body) {
      const pd = body.paid_at ? new Date(body.paid_at) : null
      if (pd && isNaN(pd.getTime())) {
        return NextResponse.json({ error: "Invalid payment date" }, { status: 400 })
      }
      updateData.paid_at = pd ? pd.toISOString() : null
    }
    if ("collection_note" in body && (auth as any).profile?.role !== "technician") {
      const cn = body.collection_note === null ? "" : String(body.collection_note)
      updateData.collection_note = cn.trim() ? cn.slice(-2000) : null
    }
    if (amount_collected === false) {
      updateData.payment_method = null
      updateData.amount_paid = null
      updateData.paid_at = null
    }
    if ("property_id" in body && (auth as any).profile?.role !== "technician") {
      const pid = body.property_id || null
      if (pid) {
        const { data: prop } = await supabase
          .from("customer_properties")
          .select("id")
          .eq("id", pid)
          .eq("customer_id", currentJob?.customer_id)
          .maybeSingle()
        if (!prop) {
          return NextResponse.json({ error: "That address does not belong to this customer" }, { status: 400 })
        }
      }
      updateData.property_id = pid
    }
    if ("amount_to_collect" in body && (auth as any).profile?.role !== "technician") {
      const raw = body.amount_to_collect
      const amt = raw === null || raw === undefined || raw === "" ? null : Number(raw)
      if (amt !== null && (!Number.isFinite(amt) || amt < 0)) {
        return NextResponse.json({ error: "Invalid amount" }, { status: 400 })
      }
      updateData.amount_to_collect = amt
    }
    if ("tent_size_cuft" in body && (auth as any).profile?.role !== "technician") {
      const raw = body.tent_size_cuft
      const ts = raw === null || raw === undefined || raw === "" ? null : Number(raw)
      if (ts !== null && (!Number.isFinite(ts) || ts < 0)) {
        return NextResponse.json({ error: "Invalid tent size" }, { status: 400 })
      }
      updateData.tent_size_cuft = ts === null ? null : Math.round(ts)
    }
    if ("hold_reason" in body && (auth as any).profile?.role !== "technician") {
      const hr = body.hold_reason === null || body.hold_reason === undefined ? "" : String(body.hold_reason).trim()
      updateData.hold_reason = hr ? hr.slice(0, 500) : null
    } else if (status !== undefined && status !== "on_hold") {
      updateData.hold_reason = null
    }
    if ("sub_amount" in body && (auth as any).profile?.role !== "technician") {
      const raw = body.sub_amount
      const sa = raw === null || raw === undefined || raw === "" ? null : Number(raw)
      if (sa !== null && (!Number.isFinite(sa) || sa < 0)) {
        return NextResponse.json({ error: "Invalid sub contractor amount" }, { status: 400 })
      }
      updateData.sub_amount = sa
    }
    const { error } = await supabase
      .from("jobs")
      .update(updateData)
      .eq("id", params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const finalServiceType = service_type || currentJob?.service_type

    // ── AUTO FOLLOW-UP JOBS ──────────────────────────────────
    if (status === "completed" && previousStatus !== "completed") {
      const jobNumber = currentJob?.job_number || ""
      const completedTypes: string[] = body.service_types?.length
        ? body.service_types
        : (currentJob?.service_types?.length ? currentJob.service_types : [finalServiceType])
      const baseJob = { ...currentJob, technician_id: technician_id || currentJob?.technician_id }
      const now = new Date()

      // Rodents -> 1 Rodent Follow Up, 4 dias despues
      if (completedTypes.includes("rodents")) {
        const { data: existing } = await supabase
          .from("jobs")
          .select("id")
          .eq("customer_id", currentJob?.customer_id)
          .eq("service_type", "rodent_follow_up")
          .ilike("office_notes", `%4-day follow-up from job ${jobNumber}%`)
          .limit(1)

        if (!existing || existing.length === 0) {
          await createFollowUpJob(
            supabase, baseJob, 4, "rodent_follow_up",
            `Auto 4-day follow-up from job ${jobNumber} (Rodents).`, now
          )
        }
      }

      // Rodents 3 -> 3 Rodent Follow Up, a +7, +14 y +21 dias
      if (completedTypes.includes("rodents_3")) {
        const { data: existing } = await supabase
          .from("jobs")
          .select("id")
          .eq("customer_id", currentJob?.customer_id)
          .ilike("office_notes", `%Rodents 3 follow-up%from job ${jobNumber}%`)
          .limit(1)

        if (!existing || existing.length === 0) {
          const offsets = [7, 14, 21]
          for (let i = 0; i < offsets.length; i++) {
            await createFollowUpJob(
              supabase, baseJob, offsets[i], "rodent_follow_up",
              `Auto Rodents 3 follow-up ${i + 1} of 3 from job ${jobNumber}.`, now
            )
          }
        }
      }

      // PATCH:contract-pm-v1: Under Contract PM -> mantener 12 meses agendados (2do miercoles), sin duplicar
      if (completedTypes.includes("under_contract_pm") || finalServiceType === "under_contract_pm") {
        await ensureContractPmSchedule(
          supabase,
          {
            customer_id: currentJob?.customer_id,
            property_id: currentJob?.property_id,
            technician_id: baseJob.technician_id || null,
            estimated_duration_min: (currentJob as any)?.estimated_duration_min || 60,
          },
          new Date(currentJob?.scheduled_at || now)
        )
      }

      // Pest control -> seguimiento a los 6 meses (sin cambios)
      if (finalServiceType === "pest_control") {
        const sixMonthsLater = new Date(currentJob?.scheduled_at || now)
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
            supabase, baseJob, 180, "pest_control",
            `6-month follow-up from job ${jobNumber}. Semi-annual pest control service.`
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
      let address = (currentJob?.customer_properties as any)?.address || ""
      if (updateData.property_id !== undefined) {
        if (updateData.property_id) {
          const { data: np } = await supabase.from("customer_properties").select("address").eq("id", updateData.property_id).maybeSingle()
          address = np?.address || ""
        } else {
          address = ""
        }
      }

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
        } else if (
          // PATCH:sms-fixes-v1: comparar la hora real, no el texto (antes cada Save mandaba "rescheduled")
          !currentJob?.scheduled_at ||
          Math.abs(new Date(scheduled_at).getTime() - new Date(currentJob.scheduled_at).getTime()) >= 60000
        ) {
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






