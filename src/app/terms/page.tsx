// PATCH:a2p-pages-v1
export const metadata = { title: "SMS Terms & Conditions | Impressive Exterminating" }

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">SMS Terms &amp; Conditions</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating Inc · Last updated: December 2026</p>
        </div>

        <div className="space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="font-bold text-slate-800 mb-2">1. Program Name and Description</h2>
            <p>
              <strong>Impressive Exterminating Notifications</strong> is a text message program run by
              Impressive Exterminating Inc. Customers who opt in receive appointment reminders and notices
              when their technician is on the way. Employees and technicians who opt in receive job
              assignments and schedule changes. We do not send marketing or promotional messages through
              this program.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">2. How to Opt In</h2>
            <p>
              Customers opt in by agreeing verbally when they call our office to schedule a service (see{" "}
              <a href="/sms-consent/customers" className="text-blue-600 hover:underline">Customer SMS Consent</a>).
              Employees and technicians opt in through our{" "}
              <a href="/sms-consent" className="text-blue-600 hover:underline">Employee SMS Consent</a> form.
              Consent to receive text messages is not a condition of purchase, service or employment.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">3. Message Frequency</h2>
            <p>
              Message frequency varies. Customers usually receive 1 to 3 messages per appointment. Employees
              and technicians usually receive 1 to 5 messages per working day.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">4. Cost</h2>
            <p>
              <strong>Message and data rates may apply.</strong> Check your mobile plan for details.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">5. Opt Out</h2>
            <p>
              You can cancel at any time. Reply <strong>STOP</strong> to any message. You will receive one
              final message confirming you have been unsubscribed, and we will not send you more messages
              unless you opt in again. You can also call us at (951) 279-3100 to opt out.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">6. Help</h2>
            <p>
              Reply <strong>HELP</strong> to any message for help, or call us at (951) 279-3100.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">7. Carriers</h2>
            <p>
              Carriers are not liable for delayed or undelivered messages.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">8. Privacy</h2>
            <p>
              See our <a href="/privacy" className="text-blue-600 hover:underline">Privacy Policy</a>. No mobile
              information will be shared with third parties or affiliates for marketing or promotional purposes.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">9. Contact Us</h2>
            <p>
              Impressive Exterminating Inc<br />
              1030 N Mountain Ave #319<br />
              Ontario, CA 91762<br />
              (951) 279-3100
            </p>
          </section>

          <div className="pt-4 border-t border-slate-100 flex gap-4 text-xs text-center">
            <a href="/privacy" className="flex-1 text-blue-600 hover:underline">Privacy Policy</a>
            <a href="/sms-consent/customers" className="flex-1 text-blue-600 hover:underline">Customer SMS Consent</a>
            <a href="/sms-consent" className="flex-1 text-blue-600 hover:underline">Employee SMS Consent</a>
          </div>
        </div>
      </div>
    </div>
  )
}
