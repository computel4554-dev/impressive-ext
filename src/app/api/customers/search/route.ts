import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") || ""
    if (q.length < 2) return NextResponse.json({ customers: [] })

    const supabase = createAdminClient()
    const { data } = await supabase
      .from("customers")
      .select("id,name,phone_primary,customer_properties(address,city)")
      .ilike("name", `%${q}%`)
      .eq("account_status", "active")
      .limit(6)

    return NextResponse.json({ customers: data || [] })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}