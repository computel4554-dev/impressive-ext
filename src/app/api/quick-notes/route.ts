import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  const supabase = await createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser) return NextResponse.json({ notes: [] })

  const { data: notes, error } = await supabase
    .from("quick_notes")
    .select("id, content, created_at, created_by")
    .order("created_at", { ascending: false })

  if (error) return NextResponse.json({ notes: [] })

  const creatorIds = Array.from(
    new Set((notes || []).map(n => n.created_by).filter(Boolean))
  ) as string[]

  let namesById: Record<string, string> = {}
  if (creatorIds.length > 0) {
    const { data: users } = await supabase
      .from("users")
      .select("id, full_name")
      .in("id", creatorIds)
    namesById = Object.fromEntries((users || []).map((u: any) => [u.id, u.full_name]))
  }

  const enriched = (notes || []).map((n: any) => ({
    ...n,
    users: n.created_by ? { full_name: namesById[n.created_by] } : null,
  }))

  return NextResponse.json({ notes: enriched })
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
    .select("id, full_name")
    .eq("auth_id", authUser.id)
    .single()

  if (!userRow) return NextResponse.json({ error: "User not found" }, { status: 404 })

  const { data: note, error } = await supabase
    .from("quick_notes")
    .insert({ content: content.trim(), created_by: userRow.id })
    .select("id, content, created_at, created_by")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ note: { ...note, users: { full_name: userRow.full_name } } })
}
