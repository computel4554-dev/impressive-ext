import { Sidebar } from "@/components/layout/Sidebar"
import { MobileNav } from "@/components/layout/MobileNav"
import { createClient } from "@/lib/supabase/server"

async function getUserProfile() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from("users")
    .select("id,full_name,role")
    .eq("auth_id", user.id)
    .single()

  if (!profile) return null

  let technicianId: string | null = null
  if (profile.role === "technician") {
    const { data: tech } = await supabase
      .from("technicians")
      .select("id")
      .eq("user_id", profile.id)
      .single()
    if (tech) technicianId = tech.id
  }

  return { ...profile, technicianId }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getUserProfile()
  const isTech = user?.role === "technician"

  return (
    <div className={`flex min-h-screen bg-slate-50 ${isTech ? "flex-col" : ""}`}>
      {!isTech && (
        <Sidebar
          role={user?.role || "dispatcher"}
          userName={user?.full_name || ""}
          technicianId={user?.technicianId || null}
        />
      )}
      <main className={`flex-1 overflow-auto ${isTech ? "pb-20" : "lg:pt-0 pt-14"}`}>
        {children}
      </main>
      {isTech && (
        <MobileNav userName={user?.full_name || ""} />
      )}
    </div>
  )
}
