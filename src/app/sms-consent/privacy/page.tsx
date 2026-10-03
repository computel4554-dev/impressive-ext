export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">SMS Privacy Policy</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating · Last updated: August 2026</p>
        </div>

        <div className="space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="font-bold text-slate-800 mb-2">1. Information We Collect</h2>
            <p>When you opt in to SMS notifications, we collect your mobile phone number, the date and time of your consent, the source of your consent (web form or SMS reply), and the version of the disclosure you accepted.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">2. How We Use Your Information</h2>
            <p>Your mobile phone number is used solely to send operational SMS notifications related to job assignments, schedule changes, and operational reminders for Impressive Exterminating. We do not use your phone number for marketing or promotional purposes.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">3. No Sharing with Third Parties</h2>
            <p>Your mobile phone number and consent information are never sold, rented, or shared with third parties for their own marketing purposes. Your information is used exclusively by Impressive Exterminating to operate this SMS notification program, and by our service providers (such as our messaging platform) solely to deliver these messages.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">4. Data Retention</h2>
            <p>We retain your consent records, including historical opt-outs and re-consents, for as long as needed to maintain an accurate audit trail and comply with applicable messaging regulations.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">5. Your Choices</h2>
            <p>You may withdraw your consent at any time by replying <strong>STOP</strong> to any message. You may provide new consent at any time by replying <strong>START</strong> or by submitting the consent form again. Consent to receive SMS messages is never a condition of employment.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">6. Data Security</h2>
            <p>Your information is stored securely and access is restricted to authorized personnel and systems required to operate this notification program.</p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">7. Contact</h2>
            <p>Impressive Exterminating<br />1030 N. Mountain Ave #319<br />Ontario, CA 91762<br />(951) 279-3100</p>
          </section>

          <div className="pt-4 border-t border-slate-100 flex gap-4 text-xs text-center">
            <a href="/sms-consent/terms" className="flex-1 text-blue-600 hover:underline">Terms &amp; Conditions</a>
            <a href="/sms-consent" className="flex-1 text-blue-600 hover:underline">SMS Consent</a>
          </div>
        </div>
      </div>
    </div>
  )
}
