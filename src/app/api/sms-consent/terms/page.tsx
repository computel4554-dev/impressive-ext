export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">SMS Terms &amp; Conditions</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating · Last updated: August 2026</p>
        </div>

        <div className="space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="font-bold text-slate-800 mb-2">1. SMS Notifications</h2>
            <p>By providing your mobile phone number and affirmatively opting in through the Impressive Exterminating SMS Notification Consent page, you consent to receive SMS notifications related to job assignments, schedule changes, and operational reminders.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">2. Purpose of Messages</h2>
            <p>Messages are sent for operational purposes only, including: new job assignments, schedule changes, and appointment reminders. No marketing messages will be sent.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">3. Message Frequency</h2>
            <p>Message frequency varies based on job assignments. Employees may receive 1–5 messages per day during working hours.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">4. Message &amp; Data Rates</h2>
            <p>Standard message and data rates may apply depending on your mobile carrier plan.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">5. Opt-Out</h2>
            <p>You may opt out at any time by replying <strong>STOP</strong> to any SMS message. After opting out, you will no longer receive automated notifications. To opt back in, reply <strong>START</strong> or contact your supervisor.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">6. Help</h2>
            <p>Reply <strong>HELP</strong> for assistance or contact us at <a href="tel:9512793100" className="text-blue-600 hover:underline">(951) 279-3100</a>.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">7. Contact</h2>
            <p>Impressive Exterminating<br />1030 N. Mountain Ave #319<br />Ontario, CA 91762<br />(951) 279-3100</p>
          </section>

          <div className="pt-4 border-t border-slate-100 flex gap-4 text-xs text-center">
            <a href="/sms-consent/privacy" className="flex-1 text-blue-600 hover:underline">Privacy Policy</a>
            <a href="/sms-consent" className="flex-1 text-blue-600 hover:underline">SMS Consent</a>
          </div>
        </div>
      </div>
    </div>
  )
}
