import { createClient } from "@/lib/supabase/server"
import { UserCog } from "lucide-react"
import SubToggle from "./SubToggle"

export default async function TechniciansPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("technicians")
    .select("id,color_hex,active,is_subcontractor,users(full_name,email,phone)")
    .eq("active", true)

  const techs = data || []

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Technicians</h1>
        <p className="text-sm text-slate-500 mt-0.5">{techs.length} active technician{techs.length !== 1 ? "s" : ""}</p>
      </div>
      {techs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm py-12 text-center text-slate-400">
          <UserCog className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p>No technicians found</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {techs.map((t: any) => {
            const user = t.users
            const initials = user?.full_name?.split(" ").map((n: string) => n[0]).join("").toUpperCase() || "?"
            return (
              <div key={t.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 flex items-center gap-4" style={{ background: t.color_hex + "15" }}>
                  <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
                    style={{ background: t.color_hex }}>
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900">{user?.full_name || "Unknown"}</p>
                    <p className="text-sm text-slate-500 truncate">{user?.email}</p>
                    <SubToggle id={t.id} initial={!!t.is_subcontractor} />
                  </div>
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>Active
                  </span>
                </div>
                {user?.phone && (
                  <div className="px-4 py-3 border-t border-slate-100 text-sm text-slate-500">
                    📞 {user.phone}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
