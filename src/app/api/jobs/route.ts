import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { syncJobToCalendar } from "@/lib/google-calendar"
import { sendSMS, jobAssignedMessage } from "@/lib/sms"
import { requireRole } from "@/lib/api-auth"
import { addDaysLA, laParts } from "@/lib/la-time"

export async function POST(request: NextRequest) {
   const auth = await requireRole(["owner", "dispatcher"])
  if (auth.error) return auth.error 
  try {
    const supabase = createAdminClient()
    const body = await request.json()
   const {
  customer_name, phone, email, address, city, state, zip,
  service_type, service_types, scheduled_at,
  duration, priority, office_notes, technician_id, 
  existing_customer_id, existing_property_id
  } = body

    const finalServiceType = service_type || "pest_control"
    const finalServiceTypes = service_types?.length > 0 ? service_types : [finalServiceType]

    // 1. Use existing customer or create new one
    let customerId: string

    if (existing_customer_id) {
      customerId = existing_customer_id
      if (email || phone) {
        await supabase.from("customers").update({
          ...(email && { email }),
          ...(phone && { phone_primary: phone }),
        }).eq("id", existing_customer_id)
      }
    } else {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .ilike("name", customer_name.trim())
        .limit(1)

      if (existing && existing.length > 0) {
        customerId = existing[0].id
      } else {
        const { data: newCustomer, error: custErr } = await supabase
          .from("customers")
          .insert({
            name: customer_name.trim(),
            phone_primary: phone || null,
            email: email || null,
            account_status: "active",
            customer_type: "residential",
          })
          .select("id")
          .single()
        if (custErr || !newCustomer) return NextResponse.json(
          { error: "Could not create customer: " + custErr?.message }, { status: 500 })
        customerId = newCustomer.id
      }
    }

    // 2. Create property if address provided
    let propertyId: string | null = existing_property_id || null
if (!propertyId && address?.trim()) {
      const { data: prop } = await supabase
        .from("customer_properties")
        .insert({
          customer_id: customerId,
          address: address.trim(),
          city: city || "",
          state: state || "CA",
          zip: zip || "",
          is_primary: true,
        })
        .select("id")
        .single()
      if (prop) propertyId = prop.id
    }

    // 3. Create job
    const { data: newJob, error: jobErr } = await supabase.from("jobs").insert({
      customer_id: customerId,
      property_id: propertyId,
      service_type: finalServiceType,
      service_types: finalServiceTypes,
      status: scheduled_at ? "scheduled" : "pending",
      priority,
      scheduled_at: scheduled_at || null,
      estimated_duration_min: parseInt(duration),
      office_notes: office_notes || null,
      technician_id: technician_id || null,
      service_subtype: body.service_subtype || null,
      tent_size_cuft: (finalServiceTypes.includes("tenting_preparing_details") || finalServiceTypes.includes("fumigation")) && Number(body.tent_size_cuft) > 0 ? Math.round(Number(body.tent_size_cuft)) : null,
      amount_to_collect: body.amount_to_collect || null,
amount_collected: body.amount_collected || false,
    }).select("id,job_number").single()

    if (jobErr || !newJob) return NextResponse.json(
      { error: "Could not create job: " + jobErr?.message }, { status: 500 })

    // 4. SMS to technician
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
        const serviceLabel = finalServiceTypes
          .map((s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase()))
          .join(", ")
        await sendSMS(techUser.phone,
          `Impressive Exterminating: You have been assigned job ${newJob.job_number} - ${customer_name.trim()} at ${address?.trim() || ""}. Services: ${serviceLabel}. Date: ${dateStr} at ${timeStr}.`)
      }
    }

    // 5. Sync to Google Calendar
    if (scheduled_at) {
      let techName: string | undefined
      if (technician_id) {
        const { data: tech } = await supabase
          .from("technicians").select("users(full_name)").eq("id", technician_id).single()
        techName = (tech?.users as any)?.full_name
      }
      const serviceLabel = finalServiceTypes
        .map((s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase()))
        .join(" + ")
      const gcalEventId = await syncJobToCalendar({
        id: newJob.id,
        job_number: newJob.job_number,
        service_type: finalServiceType,
        scheduled_at,
        estimated_duration_min: parseInt(duration),
        office_notes,
        customer_name: customer_name.trim(),
        address: address?.trim(),
        technician_name: techName,
      })
      if (gcalEventId) {
        await supabase.from("jobs").update({ gcal_event_id: gcalEventId }).eq("id", newJob.id)
      }
    }
  // Auto-schedule follow-up jobs for special services
if (finalServiceTypes.includes("rodent_follow_up")) {
  // Create 3 additional weekly follow-ups (week 2, 3, 4)
  for (let week = 1; week <= 3; week++) {
    if (scheduled_at) {
      const followUpDate = new Date(scheduled_at)
      followUpDate.setDate(followUpDate.getDate() + (week * 7))
      await supabase.from("jobs").insert({
        customer_id: customerId,
        property_id: propertyId,
        service_type: "rodent_follow_up",
        service_types: ["rodent_follow_up"],
        status: "scheduled",
        priority: "normal",
        scheduled_at: followUpDate.toISOString(),
        estimated_duration_min: parseInt(duration),
        office_notes: `Auto follow-up visit ${week + 1} of 4 (Rodent Follow Up program)`,
        technician_id: technician_id || null,
      })
    }
  }
}

if (finalServiceTypes.includes("under_contract_pm")) {
  // Create monthly Wednesday jobs indefinitely (12 months as default batch)
  if (scheduled_at) {
    const startDate = new Date(scheduled_at)
    for (let month = 1; month <= 12; month++) {
      const nextDate = new Date(startDate)
      nextDate.setMonth(nextDate.getMonth() + month)
      // Move to next Wednesday if not already Wednesday
      const dayOfWeek = nextDate.getDay()
      const daysToWed = (3 - dayOfWeek + 7) % 7
      nextDate.setDate(nextDate.getDate() + daysToWed)
      await supabase.from("jobs").insert({
        customer_id: customerId,
        property_id: propertyId,
        service_type: "under_contract_pm",
        service_types: ["under_contract_pm"],
        status: "scheduled",
        priority: "normal",
        scheduled_at: nextDate.toISOString(),
        estimated_duration_min: parseInt(duration),
        office_notes: `Under Contract PM - Monthly visit ${month + 1}`,
        technician_id: technician_id || null,
      })
    }
  }
}
    // Rodent Bait Stations: 6 visitas en total (esta + 5 mas, cada 30 dias)
    if (finalServiceTypes.includes("rodent_bait_stations") && scheduled_at) {
      const BAIT_VISITS = 6
      const BAIT_INTERVAL_DAYS = 30
      const firstVisit = new Date(scheduled_at)
      const lp = laParts(firstVisit)
      let baitTechName: string | undefined
      if (technician_id) {
        const { data: baitTech } = await supabase
          .from("technicians").select("users(full_name)").eq("id", technician_id).single()
        baitTechName = (baitTech?.users as any)?.full_name
      }
      await supabase.from("jobs").update({
        office_notes: (office_notes ? office_notes + "\n" : "") +
          "Rodent Bait Stations visit 1 of " + BAIT_VISITS + " (visits 2-" + BAIT_VISITS + " auto-scheduled every " + BAIT_INTERVAL_DAYS + " days).",
      }).eq("id", newJob.id)
      for (let n = 2; n <= BAIT_VISITS; n++) {
        const visitDate = addDaysLA(firstVisit, BAIT_INTERVAL_DAYS * (n - 1), lp.hour, lp.minute)
        const visitNotes = "Auto Rodent Bait Stations visit " + n + " of " + BAIT_VISITS + " from job " + newJob.job_number + "."
        const { data: visitJob, error: visitErr } = await supabase.from("jobs").insert({
          customer_id: customerId,
          property_id: propertyId,
          service_type: "rodent_bait_stations",
          service_types: ["rodent_bait_stations"],
          status: "scheduled",
          priority: priority || "normal",
          scheduled_at: visitDate.toISOString(),
          estimated_duration_min: parseInt(duration),
          office_notes: visitNotes,
          technician_id: technician_id || null,
        }).select("id,job_number").single()
        if (visitErr || !visitJob) {
          console.error("Bait station visit insert error:", visitErr?.message)
          continue
        }
        try {
          const evId = await syncJobToCalendar({
            id: visitJob.id,
            job_number: visitJob.job_number,
            service_type: "rodent_bait_stations",
            scheduled_at: visitDate.toISOString(),
            estimated_duration_min: parseInt(duration),
            office_notes: visitNotes,
            customer_name: customer_name.trim(),
            address: address?.trim(),
            technician_name: baitTechName,
          })
          if (evId) await supabase.from("jobs").update({ gcal_event_id: evId }).eq("id", visitJob.id)
        } catch (e) {
          console.error("Bait station calendar sync error:", e)
        }
      }
    }
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}