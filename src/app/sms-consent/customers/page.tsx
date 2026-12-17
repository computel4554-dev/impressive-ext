// PATCH:a2p-pages-v1
export const metadata = { title: "Customer SMS Consent | Impressive Exterminating" }

export default function CustomerSmsConsentPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">Customer Text Message Consent</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating Inc · Appointment notifications</p>
        </div>

        <div className="space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="font-bold text-slate-800 mb-2">How customers opt in</h2>
            <p>
              Customers call our office at <strong>(951) 279-3100</strong> to schedule a pest control service.
              During the call, our dispatcher asks if they want to receive text messages about their
              appointment and reads the statement below. Text messages are only sent if the customer says yes.
              Customers who do not agree still receive their service.
            </p>
          </section>

          <section className="bg-blue-50 border border-blue-100 rounded-lg p-4">
            <p className="font-semibold text-slate-800 mb-2">What our dispatcher says on the call:</p>
            <p className="italic text-slate-700">
              &quot;Would you like to receive text messages from Impressive Exterminating about this appointment,
              like appointment reminders and a text when your technician is on the way? Message frequency
              varies, message and data rates may apply, and you can reply STOP at any time to opt out or HELP
              for help. You can see our terms and privacy policy at impressive-ext.vercel.app/terms. Do you
              agree to receive these texts at this number?&quot;
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">How consent is recorded</h2>
            <p>
              When the customer says yes, the dispatcher marks the text message consent on the customer record
              in our scheduling system. The system saves the mobile number, the date and time, and that consent
              was given by phone. The customer then receives one confirmation text:
            </p>
            <p className="mt-2 bg-slate-50 rounded-lg p-3 text-xs italic text-slate-600">
              Impressive Exterminating: You are subscribed to appointment texts. Msg frequency varies. Msg &amp;
              data rates may apply. Reply HELP for help, STOP to opt out.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Messages customers receive</h2>
            <div className="space-y-2 text-xs">
              <p className="bg-slate-50 rounded-lg p-3 italic">
                Impressive Exterminating: Reminder - your pest control service is scheduled for Tue, Jan 13
                between 9:00 AM and 11:00 AM. Questions? Call (951) 279-3100. Reply STOP to opt out.
              </p>
              <p className="bg-slate-50 rounded-lg p-3 italic">
                Impressive Exterminating: Your technician Marco is on the way and should arrive in about 20
                minutes. Reply STOP to opt out.
              </p>
            </div>
            <p className="mt-2">
              No marketing or promotional messages are sent. Message frequency varies, usually 1 to 3 messages
              per appointment. Message and data rates may apply.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Opt out and help</h2>
            <p>
              Reply <strong>STOP</strong> to any message to stop receiving texts, or <strong>HELP</strong> for
              help. You can also call (951) 279-3100. Carriers are not liable for delayed or undelivered messages.
              No mobile information will be shared with third parties or affiliates for marketing or promotional
              purposes.
            </p>
          </section>

          <div className="pt-4 border-t border-slate-100 flex gap-4 text-xs text-center">
            <a href="/terms" className="flex-1 text-blue-600 hover:underline">SMS Terms &amp; Conditions</a>
            <a href="/privacy" className="flex-1 text-blue-600 hover:underline">Privacy Policy</a>
          </div>
        </div>
      </div>
    </div>
  )
}
