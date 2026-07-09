"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ClipboardList, LogOut } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

export function MobileNav({ userName }: { userName: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50">
      <div className="flex items-center justify-between px-6 py-3">
        <div className="text-center">
          <p className="text-xs text-slate-400">Signed in as</p>
          <p className="text-xs font-semibold text-slate-700 truncate max-w-32">{userName}</p>
        </div>
        <Link href="/my-jobs"
          className="flex flex-col items-center gap-1 px-6 py-2 rounded-xl"
          style={{ background: pathname.startsWith("/my-jobs") ? "#1A56E8" : "transparent" }}>
          <ClipboardList className="h-5 w-5" style={{ color: pathname.startsWith("/my-jobs") ? "white" : "#94a3b8" }} />
          <span className="text-xs font-semibold" style={{ color: pathname.startsWith("/my-jobs") ? "white" : "#94a3b8" }}>
            My Jobs
          </span>
        </Link>
        <button onClick={handleLogout}
          className="flex flex-col items-center gap-1 px-4 py-2">
          <LogOut className="h-5 w-5 text-slate-400" />
          <span className="text-xs text-slate-400">Sign Out</span>
        </button>
      </div>
    </div>
  )
}
