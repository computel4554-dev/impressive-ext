import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()
    const jobId = request.nextUrl.searchParams.get("job_id")
    if (!jobId) return NextResponse.json({ materials: [] })

    const { data } = await supabase
      .from("job_materials")
      .select("id,chemical,amount")
      .eq("job_id", jobId)
      .order("created_at")

    return NextResponse.json({ materials: data || [] })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createAdminClient()
    const { job_id, materials } = await request.json()

    // Delete existing and re-insert
    await supabase.from("job_materials").delete().eq("job_id", job_id)

    if (materials && materials.length > 0) {
      const rows = materials
        .filter((m: any) => m.checked)
        .map((m: any) => ({
          job_id,
          chemical: m.chemical,
          amount: m.amount || null,
        }))

      if (rows.length > 0) {
        await supabase.from("job_materials").insert(rows)
      }
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}