import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"

// GET all addresses for a customer
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner","dispatcher","technician"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const { data } = await supabase
      .from("customer_properties")
      .select("id,address,city,state,zip,access_notes,lock_code,is_primary")
      .eq("customer_id", params.id)
      .order("is_primary", { ascending: false })
    return NextResponse.json({ properties: data || [] })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// POST add new address
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner","dispatcher"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { address, city, state, zip, access_notes, lock_code, is_primary } = body

    if (is_primary) {
      await supabase
        .from("customer_properties")
        .update({ is_primary: false })
        .eq("customer_id", params.id)
    }

    const { data, error } = await supabase
      .from("customer_properties")
      .insert({
        customer_id: params.id,
        address: address.trim(),
        city: city || "",
        state: state || "CA",
        zip: zip || "",
        access_notes: access_notes || null,
        lock_code: lock_code || null,
        is_primary: is_primary || false,
      })
      .select("id")
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, id: data.id })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// DELETE an address
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner","dispatcher"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const url = new URL(request.url)
    const propertyId = url.searchParams.get("propertyId")
    
    if (!propertyId) {
      const body = await request.json()
      const id = body.propertyId
      if (!id) return NextResponse.json({ error: "propertyId required" }, { status: 400 })
      const { error } = await supabase
        .from("customer_properties")
        .delete()
        .eq("id", id)
        .eq("customer_id", params.id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true })
    }

    const { error } = await supabase
      .from("customer_properties")
      .delete()
      .eq("id", propertyId)
      .eq("customer_id", params.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}