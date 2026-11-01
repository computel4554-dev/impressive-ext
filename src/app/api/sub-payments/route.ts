import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"
import { laToDate } from "@/lib/la-time"

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Marca como pagados (o deshace) los trabajos de subcontratistas.
export async function POST(request: NextRequest) {
  const auth = await requireRole(["owner", "dispatcher"])
  if (auth.error) return auth.error
  try {
    const body = await request.json()
    const ids: string[] = Array.isArray(body.job_ids) ? body.job_ids : []
    if (ids.length === 0 || ids.length > 300 || !ids.every((x) => typeof x === "string" && ID_RE.test(x))) {
      return NextResponse.json({ error: "Invalid job list" }, { status: 400 })
    }
    const supabase = createAdminClient()

    if (body.paid === false) {
      const { error } = await supabase
        .from("jobs")
        .update({ sub_paid_at: null, sub_paid_note: null })
        .in("id", ids)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true })
    }

    let paidAt = new Date()
    if (body.paid_at) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(body.paid_at))
      if (!m) return NextResponse.json({ error: "Invalid payment date" }, { status: 400 })
      paidAt = laToDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0)
    }
    const method = String(body.method || "").trim().slice(0, 40)
    const note = String(body.note || "").trim().slice(0, 300)
    const label = [method, note].filter(Boolean).join(": ") || null

    const { data, error } = await supabase
      .from("jobs")
      .update({ sub_paid_at: paidAt.toISOString(), sub_paid_note: label })
      .in("id", ids)
      .gt("sub_amount", 0)
      .is("sub_paid_at", null)
      .select("id")
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({
      success: true,
      paid_ids: (data || []).map((r: any) => r.id),
      paid_at: paidAt.toISOString(),
      note: label,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
