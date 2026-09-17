import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  const supabase = await createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser) return NextResponse.json({ notes: [] })

  const { data: notes, error } = await supabase
    .from("quick_notes")
    .select("id, content, created_at, created_by, users(full_name)")
    .order("created_at", { ascending: false })

  if (error) return NextResponse.json({ notes: [] })

  return NextResponse.json({ notes: notes || [] })
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { content } = await request.json()
  if (!content || !content.trim()) {
    return NextResponse.json({ error: "Empty note" }, { status: 400 })
  }

  const { data: userRow } = await supabase
    .from("users")
    .select("id")
    .eq("auth_id", authUser.id)
    .single()

  if (!userRow) return NextResponse.json({ error: "User not found" }, { status: 404 })

  const { data: note, error } = await supabase
    .from("quick_notes")
    .insert({ content: content.trim(), created_by: userRow.id })
    .select("id, content, created_at, created_by, users(full_name)")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ note })
}
