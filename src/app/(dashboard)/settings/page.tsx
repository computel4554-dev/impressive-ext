import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Settings, CheckCircle2, AlertCircle } from "lucide-react"

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { gcal?: string }
}) {
  const gcalStatus = searchParams.gcal

  // Check if Google Calendar is actually connected in DB
  const supabase = createAdminClient()
  const { data: token } = await supabase
    .from("google_tokens")
    .select("id, updated_at")
    .eq("id", "00000000-0000-0000-0000-000000000001")
    .single()

  const isConnected = !!token

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Platform configuration</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <Settings className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <p className="font-semibold text-slate-800">Impressive Exterminating</p>
            <p className="text-sm text-slate-500">1030 N. Mountain Ave #319, Ontario CA 91762</p>
          </div>
        </div>
        <div className="grid gap-3 text-sm">
          <div className="flex justify-between py-2 border-b border-slate-50">
            <span className="text-slate-500">Phone</span>
            <span className="font-medium text-slate-800">(951) 279-3100</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-50">
            <span className="text-slate-500">Website</span>
            <span className="font-medium text-slate-800">impressiveexterminating.com</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-500">EPA</span>
            <span className="font-medium text-slate-800">NAT-F117372-1</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
            <span className="text-xl">📅</span>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Google Calendar</p>
            <p className="text-sm text-slate-500">Sync jobs automatically to Google Calendar</p>
          </div>
        </div>

        {gcalStatus === "error" && (
          <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Connection failed. Please try again.
          </div>
        )}

        {isConnected ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-4 py-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Google Calendar connected!</p>
                <p className="text-xs text-green-600 mt-0.5">
                  New jobs will sync automatically when scheduled.
                  {token?.updated_at && ` Last synced: ${new Date(token.updated_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
                </p>
              </div>
            </div>
            <a href="/api/auth/google"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-500 hover:bg-slate-50 transition-colors">
              Reconnect Google Calendar
            </a>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="px-4 py-3 bg-slate-50 rounded-lg text-sm text-slate-600">
              Connect your Google Calendar to automatically create events when you schedule jobs.
              Colors will match your existing calendar setup.
            </div>
            <a href="/api/auth/google"
              className="flex items-center justify-center gap-3 w-full py-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Connect Google Calendar
            </a>
          </div>
        )}
      </div>
    </div>
  )
}