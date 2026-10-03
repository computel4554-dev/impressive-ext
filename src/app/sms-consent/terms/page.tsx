export default function TermsPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-lg shadow p-8">
        <h1 className="text-2xl font-bold mb-2">SMS Terms &amp; Conditions</h1>
        <p className="text-sm text-gray-500 mb-6">Last updated: October 2026</p>

        <p className="mb-6 text-gray-700">
          This SMS messaging program (the &quot;Program&quot;) is operated by{" "}
          <strong>Hugo De la Rosa</strong>, doing business as{" "}
          <strong>Computel</strong>, a technology services provider. Computel
          builds and operates field service management software and
          communication tools on behalf of its client{" "}
          <strong>Impressive Exterminating</strong>, a pest control service
          company, for the purpose of sending job-related SMS notifications
          to Impressive Exterminating&apos;s field technicians and staff.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">1. Program Description</h2>
        <p className="mb-4 text-gray-700">
          By opting in, you agree to receive recurring operational SMS
          messages from Impressive Exterminating, sent via the Hugo De la
          Rosa (Computel) messaging platform, including job assignments,
          schedule changes, and operational reminders.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">2. Message Frequency</h2>
        <p className="mb-4 text-gray-700">
          Message frequency varies and is typically 1-5 messages per day,
          depending on your job schedule and assignments.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">3. Message &amp; Data Rates</h2>
        <p className="mb-4 text-gray-700">
          Message and data rates may apply. Charges depend on your mobile
          carrier and plan.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">4. Opt-Out</h2>
        <p className="mb-4 text-gray-700">
          You may opt out of this Program at any time by replying{" "}
          <strong>STOP</strong> to any message you receive. After opting
          out, you will receive one final confirmation message, and no
          further messages will be sent to you unless you opt back in.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">5. Help</h2>
        <p className="mb-4 text-gray-700">
          For help at any time, reply <strong>HELP</strong> to any message,
          or contact us using the information below.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">6. Not a Condition of Employment</h2>
        <p className="mb-4 text-gray-700">
          Consent to receive SMS messages is not a condition of employment
          or of receiving any service. You may decline to opt in, or opt
          out at any time, without penalty.
        </p>

        <h2 className="text-lg font-semibold mt-6 mb-2">7. Contact Us</h2>
        <p className="mb-2 text-gray-700">
          Hugo De la Rosa (Computel), on behalf of Impressive Exterminating
        </p>
        <p className="mb-2 text-gray-700">Email: computel4554@gmail.com</p>
        <p className="mb-2 text-gray-700">
          For privacy practices, see our{" "}
          <a href="/sms-consent/privacy" className="text-blue-600 underline">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  )
}
