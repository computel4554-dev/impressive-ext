"use client"
import { useState } from "react"

function normalizeUSPhone(raw: string): string | null {
  const digits = (raw || "").replace(/\D/g, "")
  if (digits.length === 10) return "+1" + digits
  if (digits.length === 11 && digits.startsWith("1")) return "+" + digits
  return null
}

export default function SMSConsentPage() {
  const [phone, setPhone] = useState("")
  const [consent, setConsent] = useState(false)
  const [honeypot, setHoneypot] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle")
  const [errorMsg, setErrorMsg] = useState("")


  async function handleSubmit() {
    if (submitting) return
    if (!normalizeUSPhone(phone)) {
      setErrorMsg("Please enter a valid 10-digit US mobile phone number.")
      setStatus("error")
      return
    }
    if (!consent) {
      setErrorMsg("Please check the consent box to subscribe.")
      setStatus("error")
      return
    }
    setSubmitting(true)
    setErrorMsg("")
    try {
      const res = await fetch("/api/sms-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, consent, honeypot }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Something went wrong. Please try again.")
        setStatus("error")
        return
      }
      setStatus("success")
    } catch {
      setErrorMsg("Network error. Please check your connection and try again.")
      setStatus("error")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 max-w-lg w-full p-8">
        <div className="text-center mb-6">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-xl font-bold text-slate-900">SMS Notification Consent</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating · Field Operations</p>
        </div>

        {status === "success" ? (
          <div className="text-center py-6 space-y-3">
            <div className="w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto text-2xl">✓</div>
            <h2 className="text-lg font-bold text-slate-900">You're subscribed</h2>
            <p className="text-sm text-slate-500">
              You'll receive SMS notifications about job assignments and schedule updates.
              Reply <strong>STOP</strong> at any time to opt out.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-slate-600">
            <p>
              As an employee or technician of Impressive Exterminating, you may receive
              SMS notifications regarding your job assignments and schedule updates.
            </p>

            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 space-y-2">
              <p className="font-semibold text-slate-800">By providing your mobile number you agree to receive:</p>
              <ul className="list-disc list-inside space-y-1 text-slate-600">
                <li>Job assignment notifications</li>
                <li>Schedule changes and updates</li>
                <li>Operational reminders</li>
              </ul>
            </div>

            <div className="bg-slate-50 rounded-lg p-4 space-y-2 text-xs text-slate-500">
              <p><strong>Message frequency:</strong> Varies based on job assignments. Typically 1–5 messages per day.</p>
              <p><strong>Message &amp; data rates may apply.</strong></p>
              <p><strong>To opt out:</strong> Reply STOP to any message.</p>
              <p><strong>For help:</strong> Reply HELP or call (951) 279-3100.</p>
            </div>

            <div className="bg-slate-50 rounded-lg p-4 space-y-1 text-xs text-slate-500">
              <p className="font-semibold text-slate-700">Example message you may receive:</p>
              <p className="italic">Impressive Exterminating: You have been assigned job IMP-2026-00123 - Customer Name at 123 Main St. Services: Pest Control. Date: Monday, October 5 at 9:00 AM.</p>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">
                  Mobile Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="(951) 555-0000"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>

              {/* Honeypot — hidden from real users, bots tend to fill every field */}
              <input
                type="text"
                value={honeypot}
                onChange={e => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="absolute opacity-0 pointer-events-none -z-10 w-0 h-0"
                aria-hidden="true"
              />

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={e => setConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0"
                />
                <span className="text-xs text-slate-600 leading-relaxed">
                  I agree to receive SMS messages from Impressive Exterminating regarding job assignments,
                  schedule changes, and operational reminders. Message frequency varies, typically 1–5 messages
                  per day. Message and data rates may apply. Reply STOP to opt out or HELP for help.
                  Consent to receive SMS messages is not a condition of employment. See our{" "}
                  <a href="/sms-consent/privacy" className="text-blue-600 hover:underline">Privacy Policy</a>
                  {" "}and{" "}
                  <a href="/sms-consent/terms" className="text-blue-600 hover:underline">Terms &amp; Conditions</a>.
                </span>
              </label>

              {status === "error" && (
                <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50"
                style={{ background: "#1A56E8" }}>
                {submitting ? "Submitting..." : "Agree & Subscribe"}
              </button>
            </div>

            <div className="flex gap-4 text-xs text-center pt-2">
              <a href="/sms-consent/privacy" className="flex-1 text-blue-600 hover:underline">Privacy Policy</a>
              <a href="/sms-consent/terms" className="flex-1 text-blue-600 hover:underline">Terms &amp; Conditions</a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
