"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Calendar, ClipboardList, Users, UserCog, Settings } from "lucide-react"
import { LogoutButton } from "./LogoutButton"

const adminNav = [
  { href: "/dashboard",   label: "Dashboard",   icon: LayoutDashboard },
  { href: "/schedule",    label: "Schedule",    icon: Calendar },
  { href: "/jobs",        label: "Jobs",        icon: ClipboardList },
  { href: "/customers",   label: "Customers",   icon: Users },
  { href: "/technicians", label: "Technicians", icon: UserCog },
]

const techNav = [
  { href: "/my-jobs",  label: "My Jobs",  icon: ClipboardList },
]

interface SidebarProps {
  role: string
  userName: string
  technicianId: string | null
}

export function Sidebar({ role, userName, technicianId }: SidebarProps) {
  const pathname = usePathname()
  const nav = role === "technician" ? techNav : adminNav

  return (
    <aside className="w-56 min-h-screen flex flex-col flex-shrink-0" style={{ background: "#0A2A7A" }}>
      <div className="p-5 border-b border-white/10">
        <p className="font-bold text-white text-sm tracking-wide uppercase">Impressive</p>
        <p className="text-white/40 text-xs tracking-widest uppercase">Exterminating</p>
      </div>
      {role === "technician" && (
        <div className="px-4 py-3 border-b border-white/10">
          <p className="text-xs text-white/40 uppercase tracking-wide">Technician</p>
          <p className="text-sm font-semibold text-white mt-0.5">{userName}</p>
        </div>
      )}
      <nav className="flex-1 p-3 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href)
          return (
            <Link key={href} href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors"
              style={{ background: active ? "#1A56E8" : "transparent", color: active ? "white" : "rgba(255,255,255,0.55)" }}
            >
              <Icon className="h-4 w-4 shrink-0" style={{ opacity: active ? 1 : 0.65 }} />
              {label}
            </Link>
          )
        })}
      </nav>
      <div className="p-3 border-t border-white/10">
        {role !== "technician" && (
          <Link href="/settings"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium mb-1"
            style={{ color: "rgba(255,255,255,0.45)" }}
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        )}
        <LogoutButton />
      </div>
    </aside>
  )
}
