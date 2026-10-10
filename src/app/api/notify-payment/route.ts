import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendSMS, paymentPendingMessage } from "@/lib/sms"
import { requireRole } from "@/lib/api-auth"

export async function POST(request: NextRequest) {
  const auth = await requireRole(["owner","dispatcher","technician"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const { job_id, technician_name } = await request.json()

    const { data: job } = await supabase
      .from("jobs")
      .select("job_number,amount_to_collect,customers(name)")
      .eq("id", job_id)
      .single()

    if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 })

    // Get Alonso's phone
    const { data: alonso } = await supabase
      .from("users")
      .select("phone")
      .eq("email", "impressivealonso@gmail.com")
      .single()

    if (!alonso?.phone) return NextResponse.json({ error: "Owner phone not found" }, { status: 404 })

    const customerName = (job.customers as any)?.name || "Unknown"
    const amount = Number(job.amount_to_collect) || 0

    await sendSMS(
      alonso.phone,
      paymentPendingMessage(technician_name, customerName, job.job_number, amount)
    )

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}