import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import crypto from "crypto"

const CONSENT_VERSION = "v1-2026-08"

const STOP_KEYWORDS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]
const START_KEYWORDS = ["START", "UNSTOP", "YES"]

function validateTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string,
  authToken: string
): boolean {
  const sortedKeys = Object.keys(params).sort()
  let data = url
  for (const key of sortedKeys) data += key + params[key]
  const computed = crypto.createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64")
  return computed === signature
}

const EMPTY_TWIML = `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const params: Record<string, string> = {}
  formData.forEach((value, key) => { params[key] = value.toString() })

  const authToken = process.env.TWILIO_AUTH_TOKEN
  if (authToken) {
    const signature = request.headers.get("x-twilio-signature") || ""
    const valid = validateTwilioSignature(request.url, params, signature, authToken)
    if (!valid) {
      return new NextResponse("Forbidden", { status: 403 })
    }
  } else {
    console.error("TWILIO_AUTH_TOKEN not set; refusing /api/twilio/inbound request")
    return new NextResponse("Server not configured", { status: 500 })
  }

  const from = (params["From"] || "").trim()
  const text = (params["Body"] || "").trim().toUpperCase()
  const supabase = createAdminClient()

  if (from && STOP_KEYWORDS.includes(text)) {
    await supabase
      .from("sms_consent_records")
      .update({ consent_status: "OPTED_OUT", opted_out_at: new Date().toISOString() })
      .eq("phone_number", from)
      .eq("consent_status", "OPTED_IN")
  } else if (from && START_KEYWORDS.includes(text)) {
    const { data: existing } = await supabase
      .from("sms_consent_records")
      .select("id, consent_status")
      .eq("phone_number", from)
      .order("consented_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (existing?.consent_status !== "OPTED_IN") {
      await supabase.from("sms_consent_records").insert({
        phone_number: from,
        consent_status: "OPTED_IN",
        consent_source: "SMS_REPLY",
        consent_version: CONSENT_VERSION,
        consented_at: new Date().toISOString(),
      })
    }
  }

  // Twilio's own Advanced Opt-Out feature sends the STOP/START confirmation text automatically,
  // so we reply with empty TwiML to avoid double-messaging the employee.
  return new NextResponse(EMPTY_TWIML, { status: 200, headers: { "Content-Type": "text/xml" } })
}
