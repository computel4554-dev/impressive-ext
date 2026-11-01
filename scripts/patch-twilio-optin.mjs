#!/usr/bin/env node
// Twilio A2P (error 30896): el boton de /sms-consent debe poder pulsarse. Tambien cierra /api/twilio/inbound sin token.
// Uso (desde la raiz del proyecto):  node scripts/patch-twilio-optin.mjs
// Todo o nada. Se puede correr varias veces.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const stamp = Date.now()
const warn = []
const log = []
const pending = []

function edit(rel, marker, ops) {
  const file = path.join(ROOT, ...rel.split("/"))
  if (!fs.existsSync(file)) { warn.push("No encuentro " + rel); return }
  const raw = fs.readFileSync(file)
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  const text0 = raw.toString("utf8").replace(/^﻿/, "")
  if (text0.includes("�")) { warn.push(rel + " no es UTF-8 limpio."); return }
  const eol = text0.includes("\r\n") ? "\r\n" : "\n"
  let t = text0.replace(/\r\n/g, "\n")
  if (t.includes(marker)) { log.push("= " + rel + ": ya estaba"); return }
  for (const op of ops) {
    let idx = -1, len = 0, n = 0
    if (typeof op.find === "string") {
      n = t.split(op.find).length - 1
      idx = t.indexOf(op.find); len = op.find.length
    } else {
      const ms = [...t.matchAll(new RegExp(op.find.source, op.find.flags.replace("g", "") + "g"))]
      n = ms.length
      if (n) { idx = ms[0].index; len = ms[0][0].length }
    }
    if (n !== 1) { warn.push(rel + ": busque '" + String(op.find).slice(0, 70) + "' y encontre " + n + " veces (esperaba 1)."); return }
    t = t.slice(0, idx) + op.text + t.slice(idx + len)
  }
  pending.push({ file, label: rel, text: t, raw, hasBom, eol })
  log.push("+ " + rel)
}

edit("src/app/sms-consent/page.tsx", "Please check the consent box", [
  { find: /^[ \t]*const canSubmit = [^\n]*\n/m, text: "" },
  { find: /^([ \t]*)if \(!canSubmit\) return\n/m,
    text: [
      "    if (submitting) return",
      "    if (!normalizeUSPhone(phone)) {",
      '      setErrorMsg("Please enter a valid 10-digit US mobile phone number.")',
      '      setStatus("error")',
      "      return",
      "    }",
      "    if (!consent) {",
      '      setErrorMsg("Please check the consent box to subscribe.")',
      '      setStatus("error")',
      "      return",
      "    }",
      "",
    ].join("\n") },
  { find: /^([ \t]*)onClick=\{handleSubmit\}\n[ \t]*disabled=\{!canSubmit\}/m,
    text: '                type="button"\n                onClick={handleSubmit}\n                disabled={submitting}' },
  { find: '<div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">',
    text: [
      '<div className="bg-slate-50 rounded-lg p-4 space-y-1 text-xs text-slate-500">',
      '              <p className="font-semibold text-slate-700">Example message you may receive:</p>',
      '              <p className="italic">Impressive Exterminating: You have been assigned job IMP-2026-00123 - Customer Name at 123 Main St. Services: Pest Control. Date: Monday, October 5 at 9:00 AM.</p>',
      '            </div>',
      '',
      '            <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">',
    ].join("\n") },
])

edit("src/app/api/twilio/inbound/route.ts", "refusing /api/twilio/inbound", [
  { find: /\} else \{\n[ \t]*console\.warn\("TWILIO_AUTH_TOKEN not set[^\n]*\)\n[ \t]*\}/,
    text: '} else {\n    console.error("TWILIO_AUTH_TOKEN not set; refusing /api/twilio/inbound request")\n    return new NextResponse("Server not configured", { status: 500 })\n  }' },
])

if (warn.length) {
  console.log("NO SE CAMBIO NADA. Avisos:\n" + warn.map((w) => " ! " + w).join("\n") + "\n\nMandame este texto completo.")
  process.exit(2)
}
for (const p of pending) {
  fs.writeFileSync(path.join(os.tmpdir(), p.label.replace(/[^a-z0-9]+/gi, "_") + "." + stamp + ".bak"), p.raw)
  fs.writeFileSync(p.file, (p.hasBom ? "﻿" : "") + p.text.replace(/\n/g, p.eol), "utf8")
}
console.log(log.join("\n") + "\n\nListo (" + pending.length + " archivos). Ahora: npm run build")
