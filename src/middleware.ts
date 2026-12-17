import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const isLoginPage = path === "/login"
  const isPublicPath = path.startsWith("/_next") ||
    path.startsWith("/api") ||
    path.startsWith("/sms-consent") ||
    // PATCH:a2p-pages-v1: politicas publicas para Twilio A2P
    path === "/privacy" ||
    path === "/terms" ||
    path === "/favicon.ico"

  if (isPublicPath) return supabaseResponse

  if (!user && !isLoginPage) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  if (user) {
    // Rol del usuario. Si no se puede leer, se trata como tecnico (minimo acceso).
    const { data: row } = await supabase
      .from("users")
      .select("role")
      .eq("auth_id", user.id)
      .single()
    const role = row?.role || "technician"
    const isTechnician = role === "technician"
    const home = isTechnician ? "/my-jobs" : "/dashboard"

    if (isLoginPage || path === "/") {
      const url = request.nextUrl.clone()
      url.pathname = home
      return NextResponse.redirect(url)
    }

    // Los tecnicos solo pueden usar /my-jobs
    if (isTechnician && !path.startsWith("/my-jobs") && !path.startsWith("/customers/")) {
      const url = request.nextUrl.clone()
      url.pathname = "/my-jobs"
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}