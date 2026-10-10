import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner","dispatcher"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { customer, property, propertyId } = body

    const { error: custErr } = await supabase
      .from("customers")
      .update({
        name: customer.name,
        customer_type: customer.customer_type,
        email: customer.email || null,
        phone_primary: customer.phone_primary || null,
        phone_secondary: customer.phone_secondary || null,
        internal_notes: customer.internal_notes || null,
        account_status: customer.account_status,
      })
      .eq("id", params.id)

    if (custErr) return NextResponse.json({ error: custErr.message }, { status: 500 })

    if (property && propertyId) {
      await supabase
        .from("customer_properties")
        .update({
          address: property.address,
          city: property.city,
          state: property.state,
          zip: property.zip,
          access_notes: property.access_notes || null,
          lock_code: property.lock_code || null,
        })
        .eq("id", propertyId)
    } else if (property && property.address) {
      await supabase
        .from("customer_properties")
        .insert({
          customer_id: params.id,
          address: property.address,
          city: property.city,
          state: property.state || "CA",
          zip: property.zip || "",
          access_notes: property.access_notes || null,
          lock_code: property.lock_code || null,
          is_primary: true,
        })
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

    const { data: jobs } = await supabase
      .from("jobs")
      .select("id")
      .eq("customer_id", params.id)

    const jobIds = jobs?.map((j: any) => j.id) || []

    if (jobIds.length > 0) {
      await supabase.from("attachments").delete().in("job_id", jobIds)
      await supabase.from("notes").delete().in("job_id", jobIds)
      await supabase.from("job_status_history").delete().in("job_id", jobIds)
      await supabase.from("jobs").delete().in("id", jobIds)
    }

    await supabase.from("customer_properties").delete().eq("customer_id", params.id)

    const { error } = await supabase.from("customers").delete().eq("id", params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}