import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { syncJobToCalendar } from "@/lib/google-calendar"

export async function POST(request: NextRequest) {
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { customer_name, phone, address, service_type, scheduled_date,
            scheduled_time, duration, priority, office_notes,
            technician_id, existing_customer_id } = body

    // 1. Use existing customer or create new one
    let customerId: string

    if (existing_customer_id) {
      customerId = existing_customer_id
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
          .insert({ name: customer_name.trim(), phone_primary: phone || null,
                    account_status: "active", customer_type: "residential" })
          .select("id")
          .single()
        if (custErr || !newCustomer) return NextResponse.json(
          { error: "Could not create customer: " + custErr?.message }, { status: 500 })
        customerId = newCustomer.id
      }
    }

    // 2. Create property if address provided
    let propertyId: string | null = null
    if (address?.trim()) {
      const { data: prop } = await supabase
        .from("customer_properties")
        .insert({ customer_id: customerId, address: address.trim(),
                  city: "Ontario", state: "CA", zip: "", is_primary: true })
        .select("id")
        .single()
      if (prop) propertyId = prop.id
    }

    // 3. Build scheduled_at
    // Use pre-computed ISO from browser if available (correct timezone)
// Fallback to server construction if not
let scheduledAt: string | null = body.scheduled_at || null
if (!scheduledAt && scheduled_date) {
  const time = scheduled_time || "08:00"
  scheduledAt = new Date(`${scheduled_date}T${time}`).toISOString()
}

    // 4. Create job
    const { data: newJob, error: jobErr } = await supabase.from("jobs").insert({
      customer_id: customerId,
      property_id: propertyId,
      service_type,
      status: scheduledAt ? "scheduled" : "pending",
      priority,
      scheduled_at: scheduledAt,
      estimated_duration_min: parseInt(duration),
      office_notes: office_notes || null,
      technician_id: technician_id || null,
    }).select("id,job_number").single()

    if (jobErr || !newJob) return NextResponse.json(
      { error: "Could not create job: " + jobErr?.message }, { status: 500 })

    // 5. Sync to Google Calendar if scheduled
    if (scheduledAt) {
      let techName: string | undefined
      if (technician_id) {
        const { data: tech } = await supabase
          .from("technicians")
          .select("users(full_name)")
          .eq("id", technician_id)
          .single()
        techName = (tech?.users as any)?.full_name
      }

      const gcalEventId = await syncJobToCalendar({
        id: newJob.id,
        job_number: newJob.job_number,
        service_type,
        scheduled_at: scheduledAt,
        estimated_duration_min: parseInt(duration),
        office_notes,
        customer_name: customer_name.trim(),
        address: address?.trim(),
        technician_name: techName,
      })

      if (gcalEventId) {
        await supabase.from("jobs")
          .update({ gcal_event_id: gcalEventId })
          .eq("id", newJob.id)
      }
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}