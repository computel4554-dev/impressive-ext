import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export type Role = "owner" | "dispatcher" | "technician"

type AuthResult =
  | { error: NextResponse; profile?: undefined }
  | { error?: undefined; profile: { id: string; full_name: string; role: Role } }

// Verifica que haya sesion y que el rol este permitido.
// Uso:  const auth = await requireRole(["owner", "dispatcher"])
//       if (auth.error) return auth.error
export async function requireRole(allowed: Role[]): Promise<AuthResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }

  const { data: profile } = await supabase
    .from("users")
    .select("id, full_name, role")
    .eq("auth_id", user.id)
    .single()

  if (!profile || !allowed.includes(profile.role as Role)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
  }

  return { profile: profile as { id: string; full_name: string; role: Role } }
}