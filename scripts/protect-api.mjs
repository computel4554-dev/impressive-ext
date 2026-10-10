#!/usr/bin/env node
// Agrega requireRole(...) al inicio de cada handler de las rutas /api que lo necesitan.
// Uso (desde la raiz del proyecto):  node scripts/protect-api.mjs [--dry-run]
// Se puede correr varias veces: si el handler ya tiene requireRole, lo salta.
import fs from "node:fs"
import path from "node:path"

const DRY = process.argv.includes("--dry-run")
const ALL = ["owner", "dispatcher", "technician"]
const OD = ["owner", "dispatcher"]
const O = ["owner"]

const RULES = {
  "attachments/route.ts": { POST: ALL },
  "auth/google/route.ts": { GET: O },
  "auth/google/callback/route.ts": { GET: O },
  "customers/search/route.ts": { GET: ALL },
  "customers/[id]/route.ts": { PATCH: OD, DELETE: OD },
  "customers/[id]/addresses/route.ts": { GET: ALL, POST: OD, DELETE: OD },
  "job-materials/route.ts": { GET: ALL, POST: ALL },
  "jobs/attachments/route.ts": { POST: ALL },
  "jobs/[id]/route.ts": { PATCH: ALL, DELETE: OD },
  "notify-payment/route.ts": { POST: ALL },
  "reports/pdf/route.ts": { GET: OD },
}

const IMPORT = 'import { requireRole } from "@/lib/api-auth"'
const base = path.join(process.cwd(), "src", "app", "api")
let problems = 0

for (const [rel, fns] of Object.entries(RULES)) {
  const file = path.join(base, ...rel.split("/"))
  if (!fs.existsSync(file)) { console.log("! No existe: " + rel); problems++; continue }
  const raw = fs.readFileSync(file)
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  let text = raw.toString("utf8").replace(/^\uFEFF/, "")
  const eol = text.includes("\r\n") ? "\r\n" : "\n"
  let changed = false

  for (const [fn, roles] of Object.entries(fns)) {
    const m = new RegExp(`export\\s+async\\s+function\\s+${fn}\\s*\\(`).exec(text)
    if (!m) { console.log(`! ${rel}: no encontre ${fn}`); problems++; continue }
    let i = m.index + m[0].length, depth = 1
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === "(") depth++
      else if (text[i] === ")") depth--
    }
    const open = text.indexOf("{", i)
    if (open === -1) { console.log(`! ${rel}: ${fn} sin cuerpo`); problems++; continue }
    let d = 0, end = -1
    for (let k = open; k < text.length; k++) {
      if (text[k] === "{") d++
      else if (text[k] === "}") { d--; if (d === 0) { end = k; break } }
    }
    if (text.slice(open, end).includes("requireRole(")) { console.log(`= ${rel} ${fn}: ya protegido`); continue }
    const guard = `${eol}  const auth = await requireRole(${JSON.stringify(roles)})${eol}  if (auth.error) return auth.error`
    text = text.slice(0, open + 1) + guard + text.slice(open + 1)
    changed = true
    console.log(`+ ${rel} ${fn}: ${roles.join(", ")}`)
  }

  if (changed && !text.includes(IMPORT)) {
    const lines = text.split(eol)
    let last = -1
    lines.forEach((l, idx) => { if (/^import\s/.test(l)) last = idx })
    lines.splice(last + 1, 0, IMPORT)
    text = lines.join(eol)
  }
  if (changed && !DRY) fs.writeFileSync(file, (hasBom ? "\uFEFF" : "") + text, "utf8")
}
console.log(DRY ? "\n(DRY RUN: no se escribio nada)" : "\nListo.")
if (problems) { console.log(`Hubo ${problems} aviso(s) con !`); process.exit(2) }