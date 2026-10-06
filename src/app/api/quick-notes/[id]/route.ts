import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { data: deleted, error } = await supabase
    .from("quick_notes")
    .delete()
    .eq("id", params.id)
    .select("id")

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Si no se borro ninguna fila (nota inexistente o la base de datos no permite borrar), avisamos
  if (!deleted || deleted.length === 0) {
    return NextResponse.json({ error: "Note not found or not allowed to delete" }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}