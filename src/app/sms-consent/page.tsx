export default function SMSConsentPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 max-w-lg w-full p-8">
        <div className="text-center mb-6">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-xl font-bold text-slate-900">SMS Notification Consent</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating · Field Operations</p>
        </div>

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

          <div className="flex gap-4 text-xs text-center">
            <a href="/privacy" className="flex-1 text-blue-600 hover:underline">Privacy Policy</a>
            <a href="/terms" className="flex-1 text-blue-600 hover:underline">Terms &amp; Conditions</a>
          </div>
        </div>
      </div>
    </div>
  )
}