import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

const ALLOWED_EMAILS = ["impressivealonso@gmail.com", "leahann001@yahoo.com"]

export async function GET() {
  const supabase = await createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser) return NextResponse.json({ allowed: false })

  const { data: userRow } = await supabase
    .from("users")
    .select("email")
    .eq("auth_id", authUser.id)
    .single()

  const allowed = !!userRow?.email && ALLOWED_EMAILS.includes(userRow.email)

  return NextResponse.json({ allowed })
}
