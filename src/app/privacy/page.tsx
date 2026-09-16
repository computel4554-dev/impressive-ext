export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating · Last updated: August 2026</p>
        </div>

        <div className="space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="font-bold text-slate-800 mb-2">SMS Messaging</h2>
            <p>Impressive Exterminating sends SMS notifications exclusively to its employees and technicians for job assignment and scheduling purposes. Employee and technician mobile phone numbers are collected directly through our SMS Notification Consent process. Employees and technicians affirmatively consent to receive operational SMS notifications regarding job assignments, schedule changes, and operational reminders.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">No Sharing of Mobile Numbers</h2>
            <p>We do not sell, rent, share, or disclose employee mobile phone numbers to any third parties for marketing or any other purposes. Mobile numbers are used solely for internal operational communications.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Message Frequency</h2>
            <p>Message frequency varies based on job assignments. Employees may receive messages when they are assigned a new job or when an existing job is rescheduled. Typical frequency is 1–5 messages per day during working hours.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Message and Data Rates</h2>
            <p>Message and data rates may apply depending on your mobile carrier plan.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Opt-Out</h2>
            <p>To stop receiving SMS messages, reply STOP to any message. For assistance, reply HELP or contact us at (951) 279-3100.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Contact</h2>
            <p>Impressive Exterminating<br />1030 N. Mountain Ave #319<br />Ontario, CA 91762<br />(951) 279-3100</p>
          </section>

          <div className="pt-4 border-t border-slate-100 flex gap-4 text-xs text-center">
            <a href="/terms" className="flex-1 text-blue-600 hover:underline">Terms &amp; Conditions</a>
            <a href="/sms-consent" className="flex-1 text-blue-600 hover:underline">SMS Consent</a>
          </div>
        </div>
      </div>
    </div>
  )
}
