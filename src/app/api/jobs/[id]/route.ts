import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { status, technician_id, office_notes, scheduled_at, estimated_duration_min, technician_notes } = body

    const updateData: any = {
      status,
      technician_id: technician_id || null,
      office_notes,
    }

    if (scheduled_at) updateData.scheduled_at = scheduled_at
    if (estimated_duration_min) updateData.estimated_duration_min = parseInt(estimated_duration_min)
    if (technician_notes) updateData.technician_notes = technician_notes

    const { error } = await supabase
      .from("jobs")
      .update(updateData)
      .eq("id", params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}