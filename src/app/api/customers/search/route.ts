import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"

export async function GET(request: NextRequest) {
  const auth = await requireRole(["owner","dispatcher","technician"])
  if (auth.error) return auth.error
  try {
    const q = request.nextUrl.searchParams.get("q") || ""
    if (q.length < 2) return NextResponse.json({ customers: [] })

    const supabase = createAdminClient()

    // Search by name or phone
    const { data: byName } = await supabase
      .from("customers")
      .select("id,name,phone_primary,email,customer_properties(address,city)")
      .or(`name.ilike.%${q}%,phone_primary.ilike.%${q}%,email.ilike.%${q}%`)
      .eq("account_status", "active")
      .limit(6)

    // Search by address
    const { data: byAddress } = await supabase
      .from("customer_properties")
      .select("customer_id,address,city,customers(id,name,phone_primary,email)")
      .ilike("address", `%${q}%`)
      .limit(6)

    // Merge results removing duplicates
    const existingIds = new Set((byName || []).map((c: any) => c.id))
    const fromAddress = (byAddress || [])
      .filter((p: any) => p.customers && !existingIds.has(p.customers.id))
      .map((p: any) => ({
        id: p.customers.id,
        name: p.customers.name,
        phone_primary: p.customers.phone_primary,
        email: p.customers.email,
        properties: [{ address: p.address, city: p.city }],
      }))

    const nameResults = (byName || []).map((c: any) => ({
      ...c,
      properties: c.customer_properties,
    }))

    const customers = [...nameResults, ...fromAddress].slice(0, 8)

    return NextResponse.json({ customers })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}