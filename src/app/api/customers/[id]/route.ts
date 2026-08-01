import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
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
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const supabase = createAdminClient()

    // Delete related records first
    await supabase.from("attachments").delete().eq("job_id",
      supabase.from("jobs").select("id").eq("customer_id", params.id) as any)
    await supabase.from("notes").delete().in("job_id",
      (await supabase.from("jobs").select("id").eq("customer_id", params.id)).data?.map((j:any) => j.id) || [])
    await supabase.from("job_status_history").delete().in("job_id",
      (await supabase.from("jobs").select("id").eq("customer_id", params.id)).data?.map((j:any) => j.id) || [])
    await supabase.from("jobs").delete().eq("customer_id", params.id)
    await supabase.from("customer_properties").delete().eq("customer_id", params.id)
    const { error } = await supabase.from("customers").delete().eq("id", params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}