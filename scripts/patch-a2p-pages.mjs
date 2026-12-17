// patch-a2p-pages.mjs  (PATCH:a2p-pages-v1)
// Paginas publicas para la campana A2P 10DLC de Twilio (marca Impressive Exterminating Inc):
//   1) /privacy  -> reescrita: Impressive Exterminating Inc, clientes y empleados, sin compartir datos de SMS
//   2) /terms    -> nueva: terminos del programa SMS (STOP, HELP, tarifas, carriers not liable)
//   3) /sms-consent/customers -> nueva: como dan consentimiento los clientes (verbal, por telefono con la oficina)
//   4) /sms-consent/privacy y /sms-consent/terms -> redirigen a /privacy y /terms (ya no dicen Computel)
//   5) middleware: /privacy y /terms quedan publicas (sin login)
// Todo o nada, idempotente, conserva BOM y CRLF, respaldos en la carpeta temporal, sale con codigo 2 si algo no coincide.
// Uso (desde la raiz del proyecto):  node scripts/patch-a2p-pages.mjs

import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const MARK = "PATCH:a2p-pages-v1"
const ROOT = process.cwd()

function fail(msg) {
  console.error("ERROR: " + msg)
  console.error("No se cambio ningun archivo.")
  process.exit(2)
}

if (!fs.existsSync(path.join(ROOT, "package.json")) || !fs.existsSync(path.join(ROOT, "src", "app"))) {
  fail("Corre este script desde la raiz del proyecto (C:\\Users\\Workstation\\impressive-ext).")
}

// ---------- utilidades de formato ----------
function readFmt(rel) {
  const abs = path.join(ROOT, rel)
  const buf = fs.readFileSync(abs)
  let text = buf.toString("utf8")
  const bom = text.charCodeAt(0) === 0xfeff
  if (bom) text = text.slice(1)
  const crlf = text.includes("\r\n")
  text = text.replace(/\r\n/g, "\n")
  return { abs, text, bom, crlf }
}
function serialize(text, bom, crlf) {
  let out = text.replace(/\r\n/g, "\n")
  if (crlf) out = out.replace(/\n/g, "\r\n")
  return (bom ? "\ufeff" : "") + out
}

// ---------- contenido de las paginas ----------
const UPDATED = "December 2026"

const PRIVACY = `// ${MARK}
export const metadata = { title: "Privacy Policy | Impressive Exterminating" }

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating Inc · Last updated: ${UPDATED}</p>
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
              will not be shared with any third parties. We do not sell or rent your personal information.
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
`

const TERMS = `// ${MARK}
export const metadata = { title: "SMS Terms & Conditions | Impressive Exterminating" }

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Impressive Exterminating" className="h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">SMS Terms &amp; Conditions</h1>
          <p className="text-sm text-slate-500 mt-1">Impressive Exterminating Inc · Last updated: ${UPDATED}</p>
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
`

const CUSTOMERS = `// ${MARK}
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
`

function redirectPage(fnName, to) {
  return `// ${MARK}
import { redirect } from "next/navigation"

// Las politicas viven en ${to}; esta ruta vieja solo redirige.
export default function ${fnName}() {
  redirect("${to}")
}
`
}

// ---------- plan de cambios ----------
// kind: "replace" (reemplaza todo el archivo; exige ancla), "create" (archivo nuevo), "edit" (busca y reemplaza)
const plan = [
  { rel: "src/app/privacy/page.tsx", kind: "replace", anchor: "export default function PrivacyPage", content: PRIVACY },
  { rel: "src/app/terms/page.tsx", kind: "create", content: TERMS },
  { rel: "src/app/sms-consent/customers/page.tsx", kind: "create", content: CUSTOMERS },
  { rel: "src/app/sms-consent/privacy/page.tsx", kind: "replace", anchor: "export default function PrivacyPage", content: redirectPage("SmsPrivacyRedirect", "/privacy") },
  { rel: "src/app/sms-consent/terms/page.tsx", kind: "replace", anchor: "export default function TermsPage", content: redirectPage("SmsTermsRedirect", "/terms") },
  {
    rel: "src/middleware.ts", kind: "edit",
    find: '    path.startsWith("/sms-consent") ||\n',
    replace: '    path.startsWith("/sms-consent") ||\n    // ' + MARK + ': politicas publicas para Twilio A2P\n    path === "/privacy" ||\n    path === "/terms" ||\n',
  },
]

// ---------- fase 1: validar todo antes de escribir ----------
const writes = []
let already = 0
for (const step of plan) {
  const abs = path.join(ROOT, step.rel)
  const exists = fs.existsSync(abs)

  if (step.kind === "create") {
    if (exists) {
      const f = readFmt(step.rel)
      if (f.text.includes(MARK)) { already++; continue }
      fail(step.rel + " ya existe y no es de este parche. Revisalo antes de correrlo.")
    }
    // Archivos nuevos: CRLF sin BOM (como la mayoria del proyecto)
    writes.push({ rel: step.rel, abs, data: serialize(step.content, false, true), isNew: true })
    continue
  }

  if (!exists) fail("No se encontro " + step.rel)
  const f = readFmt(step.rel)
  if (f.text.includes(MARK)) { already++; continue }

  if (step.kind === "replace") {
    if (!f.text.includes(step.anchor)) fail("Ancla no encontrada en " + step.rel + ": " + step.anchor)
    writes.push({ rel: step.rel, abs, data: serialize(step.content, f.bom, f.crlf), isNew: false })
  } else if (step.kind === "edit") {
    const count = f.text.split(step.find).length - 1
    if (count !== 1) fail("Ancla en " + step.rel + " encontrada " + count + " veces (se esperaba 1): " + JSON.stringify(step.find))
    writes.push({ rel: step.rel, abs, data: serialize(f.text.replace(step.find, step.replace), f.bom, f.crlf), isNew: false })
  }
}

if (writes.length === 0) {
  console.log("Nada que hacer: el parche " + MARK + " ya estaba aplicado (" + already + " archivos).")
  process.exit(0)
}

// ---------- fase 2: respaldos ----------
const stamp = new Date().toISOString().replace(/[:.]/g, "-")
const backupDir = path.join(os.tmpdir(), "impressive-backup-a2p-pages-" + stamp)
fs.mkdirSync(backupDir, { recursive: true })
for (const w of writes) {
  if (w.isNew) continue
  const dest = path.join(backupDir, w.rel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(w.abs, dest)
}

// ---------- fase 3: escribir (con reversa si algo falla) ----------
const done = []
try {
  for (const w of writes) {
    fs.mkdirSync(path.dirname(w.abs), { recursive: true })
    fs.writeFileSync(w.abs, w.data)
    done.push(w)
  }
} catch (e) {
  for (const w of done) {
    try {
      if (w.isNew) fs.unlinkSync(w.abs)
      else fs.copyFileSync(path.join(backupDir, w.rel), w.abs)
    } catch {}
  }
  fail("Fallo al escribir (" + e.message + "). Se restauraron los archivos.")
}

console.log("OK " + MARK)
for (const w of writes) console.log("  " + (w.isNew ? "nuevo     " : "modificado") + "  " + w.rel)
if (already) console.log("  (" + already + " archivos ya tenian el parche)")
console.log("Respaldos: " + backupDir)
