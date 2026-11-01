#!/usr/bin/env node
// Sub Payables: incluir trabajos ya hechos aunque sigan en "scheduled" (fecha pasada).
// Uso (desde la raiz del proyecto):  node scripts/patch-subpay-status.mjs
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
  if (!fs.existsSync(file)) { warn.push("No encuentro " + rel + " (corriste antes patch-hold-subs.mjs?)"); return }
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

const STATUSES = '["completed", "scheduled", "in_progress", "needs_followup"]'

edit("src/app/(dashboard)/sub-payables/page.tsx", "lte(\"scheduled_at\"", [
  { find: '.select("id,job_number,scheduled_at,', text: '.select("id,job_number,status,scheduled_at,' },
  { find: '.eq("status", "completed")', text: '.in("status", ' + STATUSES + ')\n    .lte("scheduled_at", new Date().toISOString())' },
  { find: 'serviced_at: (j.scheduled_at || null) as string | null,', text: 'serviced_at: (j.scheduled_at || null) as string | null,\n      status: (j.status || "") as string,' },
])
edit("src/app/(dashboard)/sub-payables/SubPayablesClient.tsx", "r.status !== \"completed\"", [
  { find: '  serviced_at: string | null\n', text: '  serviced_at: string | null\n  status: string\n' },
  { find: '{" - "}{fmtDate(r.serviced_at)}{" - "}{r.service}', text: '{" - "}{fmtDate(r.serviced_at)}{" - "}{r.service}\n                        {r.status !== "completed" && (\n                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold uppercase">{r.status.replace(/_/g, " ")}</span>\n                        )}' },
  { find: 'What you owe sub contractors for completed jobs', text: 'What you owe sub contractors for jobs already done (completed, or past their date)' },
])
edit("src/app/(dashboard)/dashboard/page.tsx", "needs_followup\"]", [
  { find: /\.eq\("status", "completed"\)\n([ \t]*)\.gt\("sub_amount", 0\)/, text: '.in("status", ' + STATUSES + ')\n    .lte("scheduled_at", new Date().toISOString())\n    .gt("sub_amount", 0)' },
  { find: 'Owed to sub contractors for completed jobs', text: 'Owed to sub contractors for jobs already done' },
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
