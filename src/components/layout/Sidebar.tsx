"use client"
import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Calendar, ClipboardList, Users, UserCog, Settings, Menu, X, DollarSign } from "lucide-react"
import { LogoutButton } from "./LogoutButton"
import Image from "next/image"
import { BarChart2 } from "lucide-react"
import { Wallet } from "lucide-react"

const adminNav = [
  { href: "/dashboard",   label: "Dashboard",   icon: LayoutDashboard },
  { href: "/schedule",    label: "Schedule",    icon: Calendar },
  { href: "/jobs",        label: "Jobs",        icon: ClipboardList },
  { href: "/customers",   label: "Customers",   icon: Users },
  { href: "/technicians", label: "Technicians", icon: UserCog },
  { href: "/reports",     label: "Reports",     icon: BarChart2 },
  { href: "/collections", label: "Payments", icon: DollarSign },
  { href: "/sub-payables", label: "Sub Payables", icon: Wallet },
]

interface SidebarProps {
  role: string
  userName: string
  technicianId: string | null
}

export function Sidebar({ role, userName, technicianId }: SidebarProps) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const nav = adminNav

  const NavContent = () => (
    <>
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <Image src="/logo.png" alt="Impressive Exterminating" width={140} height={65} className="object-contain" />
        <button onClick={() => setOpen(false)} className="lg:hidden text-white/40 hover:text-white ml-2">
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 p-3 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href)
          return (
            <Link key={href} href={href}
              onClick={() => setOpen(false)}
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
        <Link href="/settings"
          onClick={() => setOpen(false)}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium mb-1"
          style={{ color: "rgba(255,255,255,0.45)" }}
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
        <LogoutButton />
      </div>
    </>
  )

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-2 border-b border-white/10"
        style={{ background: "#0A2A7A" }}>
        <Image src="/logo.png" alt="Impressive Exterminating" width={100} height={46} className="object-contain" />
        <button onClick={() => setOpen(true)} className="text-white p-1">
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Mobile overlay */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="relative w-64 flex flex-col min-h-screen z-50" style={{ background: "#0A2A7A" }}>
            <NavContent />
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-56 min-h-screen flex-col flex-shrink-0" style={{ background: "#0A2A7A" }}>
        <NavContent />
      </aside>
    </>
  )
}
