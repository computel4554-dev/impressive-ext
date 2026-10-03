import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

// Bump this whenever the wording on /sms-consent or /sms-consent/terms materially changes
const CONSENT_VERSION = "v1-2026-08"

const RATE_LIMIT_WINDOW_MINUTES = 10
const RATE_LIMIT_MAX_SUBMISSIONS = 5

function normalizeUSPhone(raw: string): string | null {
  const digits = (raw || "").replace(/\D/g, "")
  if (digits.length === 10) return "+1" + digits
  if (digits.length === 11 && digits.startsWith("1")) return "+" + digits
  return null
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0].trim()
  return request.headers.get("x-real-ip") || "unknown"
}

export async function POST(request: NextRequest) {
  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 })
  }

  // Honeypot: real users never see or fill this field (hidden via CSS on the page).
  if (body.honeypot) {
    return NextResponse.json({ ok: false, error: "Invalid submission." }, { status: 400 })
  }

  if (!body.consent) {
    return NextResponse.json(
      { ok: false, error: "You must check the consent box to subscribe." },
      { status: 400 }
    )
  }

  const phone = normalizeUSPhone(body.phone)
  if (!phone) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid US mobile phone number." },
      { status: 400 }
    )
  }

  const ip = getClientIp(request)
  const userAgent = request.headers.get("user-agent") || "unknown"
  const supabase = createAdminClient()

  // Basic abuse / bot protection: cap submissions per IP in a rolling window
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MINUTES * 60 * 1000).toISOString()
  const { count } = await supabase
    .from("sms_consent_records")
    .select("id", { count: "exact", head: true })
    .eq("ip_address", ip)
    .gte("created_at", windowStart)

  if ((count || 0) >= RATE_LIMIT_MAX_SUBMISSIONS) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please try again later." },
      { status: 429 }
    )
  }

  // Prevent duplicate ACTIVE registrations, but keep history intact (audit trail)
  const { data: existing } = await supabase
    .from("sms_consent_records")
    .select("id, consent_status")
    .eq("phone_number", phone)
    .order("consented_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existing?.consent_status === "OPTED_IN") {
    return NextResponse.json({ ok: true, alreadySubscribed: true })
  }

  const { error } = await supabase.from("sms_consent_records").insert({
    phone_number: phone,
    consent_status: "OPTED_IN",
    consent_source: "WEB_FORM",
    consent_version: CONSENT_VERSION,
    consented_at: new Date().toISOString(),
    ip_address: ip,
    user_agent: userAgent,
  })

  if (error) {
    console.error("sms-consent insert error:", error.message)
    return NextResponse.json(
      { ok: false, error: "Could not save your registration. Please try again." },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
