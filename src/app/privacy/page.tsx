// PATCH:a2p-pages-v1
export const metadata = { title: "Privacy Policy | Impressive Exterminating" }

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating Inc · Last updated: December 2026</p>
        </div>

        <div className="space-y-6 text-sm text-slate-600 leading-relaxed">
          <section>
            <p>
              This Privacy Policy explains how Impressive Exterminating Inc (&quot;Impressive Exterminating&quot;,
              &quot;we&quot;, &quot;us&quot;) collects, uses and protects personal information, including the
              mobile phone numbers of our customers, employees and technicians who receive text messages from us.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Information We Collect</h2>
            <p>
              We collect the information you give us when you schedule a service or work with us: your name,
              service address, email address, phone number, service history and notes about your appointments.
              When you agree to receive text messages, we also record your mobile number, the date and time of
              your consent, and how it was given (for example, by phone with our office).
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">How We Use Your Information</h2>
            <p>
              We use your information to schedule and perform pest control services, send appointment reminders,
              let you know when a technician is on the way, answer your questions, and run our business. For
              employees and technicians, we use mobile numbers to send job assignments and schedule changes.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Text Messaging (SMS)</h2>
            <p>
              We only send text messages to people who have agreed to receive them. Customer messages are
              service notifications only: appointment reminders and technician arrival notices. Employee and
              technician messages are job assignments and schedule updates. Message frequency varies. Message
              and data rates may apply. Reply <strong>STOP</strong> to any message to opt out, or{" "}
              <strong>HELP</strong> for help. See our <a href="/terms" className="text-blue-600 hover:underline">SMS Terms &amp; Conditions</a>.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">No Sharing of Mobile Information</h2>
            <p>
              <strong>
                No mobile information will be shared with third parties or affiliates for marketing or
                promotional purposes.
              </strong>{" "}
              Text messaging originator opt-in data and consent are excluded from any information sharing and
              will not be shared with any third parties. We do not sell or share your SMS opt-in data or personal information with third parties for marketing purposes.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Service Providers</h2>
            <p>
              We use trusted service providers to operate our scheduling software and to deliver text messages.
              They may only use your information to provide those services to us, and never for their own
              marketing.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Data Retention and Security</h2>
            <p>
              We keep your information while you are a customer or employee and as long as needed for our records
              and legal obligations, including a history of text message consents and opt-outs. We use reasonable
              administrative, technical and physical safeguards to protect your information.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Your Choices</h2>
            <p>
              You can opt out of text messages at any time by replying STOP, or by calling our office. You may ask
              us to update or delete your information by contacting us below.
            </p>
          </section>

          <section>
            <h2 className="font-bold text-slate-800 mb-2">Contact Us</h2>
            <p>
              Impressive Exterminating Inc<br />
              1030 N Mountain Ave #319<br />
              Ontario, CA 91762<br />
              (951) 279-3100
            </p>
          </section>

          <div className="pt-4 border-t border-slate-100 flex gap-4 text-xs text-center">
            <a href="/terms" className="flex-1 text-blue-600 hover:underline">SMS Terms &amp; Conditions</a>
            <a href="/sms-consent/customers" className="flex-1 text-blue-600 hover:underline">Customer SMS Consent</a>
            <a href="/sms-consent" className="flex-1 text-blue-600 hover:underline">Employee SMS Consent</a>
          </div>
        </div>
      </div>
    </div>
  )
}
