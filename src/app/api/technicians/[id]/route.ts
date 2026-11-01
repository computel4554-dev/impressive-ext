import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(["owner", "dispatcher"])
  if (auth.error) return auth.error
  try {
    const body = await request.json()
    if (typeof body.is_subcontractor !== "boolean") {
      return NextResponse.json({ error: "is_subcontractor must be true or false" }, { status: 400 })
    }
    const supabase = createAdminClient()
    const { error } = await supabase
      .from("technicians")
      .update({ is_subcontractor: body.is_subcontractor })
      .eq("id", params.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
