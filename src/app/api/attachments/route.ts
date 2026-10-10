import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"

export async function POST(request: NextRequest) {
  const auth = await requireRole(["owner","dispatcher","technician"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const body = await request.json()
    const { job_id, storage_key, attachment_type, file_name } = body

    const { error } = await supabase
      .from("attachments")
      .insert({
        job_id,
        storage_key,
        attachment_type: attachment_type || "photo_during",
        file_name: file_name || "photo.jpg",
      })

    if (error) {
      console.error("Attachment insert error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error("Attachment API error:", err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}