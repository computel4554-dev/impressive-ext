// patch-schedule-allday-service.mjs
// Muestra el servicio (ej. Fumigation) en los bloques "All day" del Schedule.
// Todo o nada, idempotente, conserva BOM y CRLF. Sale con codigo 2 si algo no coincide.
import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const ROOT = process.cwd()
const FILE = path.join(ROOT, "src", "app", "(dashboard)", "schedule", "page.tsx")
const MARK = "PATCH:schedule-allday-service-v1"

function fail(msg) { console.error("ERROR: " + msg); process.exit(2) }

if (!fs.existsSync(FILE)) fail("No existe " + FILE + " (corre el script desde la carpeta del proyecto)")

const raw = fs.readFileSync(FILE, "utf8")
const hasBOM = raw.charCodeAt(0) === 0xFEFF
let text = hasBOM ? raw.slice(1) : raw
const crlf = text.includes("\r\n")
if (crlf) text = text.replace(/\r\n/g, "\n")

if (text.includes(MARK)) { console.log("schedule/page.tsx: ya estaba parchado"); process.exit(0) }

const edits = [
  {
    name: "label de servicios en AllDayBlock",
    old: '    const d = Math.round((job.estimated_duration_min || 480) / 240) / 2 // PATCH:fumigation-rules-v2\n',
    new: '    const d = Math.round((job.estimated_duration_min || 480) / 240) / 2 // PATCH:fumigation-rules-v2\n' +
         '    const svcList: string[] = job.service_types?.length ? job.service_types : (job.service_type ? [job.service_type] : []) // ' + MARK + '\n' +
         '    const svcLabel = svcList.map((s: string) => serviceLabels[s] || s).join(", ")\n',
  },
  {
    name: "tooltip del bloque",
    old: '        className="block rounded-md px-2 py-1 text-white text-xs font-semibold truncate hover:opacity-90 mb-1"\n        style={{ background: color }}>',
    new: '        className="block rounded-md px-2 py-1 text-white text-xs font-semibold truncate hover:opacity-90 mb-1"\n        title={[(job.customers as any)?.name, svcLabel, (job.customer_properties as any)?.city].filter(Boolean).join(" · ")}\n        style={{ background: color }}>',
  },
  {
    name: "texto del bloque",
    old: '{emoji} {(job.customers as any)?.name}{(job.customer_properties as any)?.city ? " · " + (job.customer_properties as any).city : ""} · {d}d',
    new: '{emoji} {(job.customers as any)?.name}{svcLabel ? " · " + svcLabel : ""}{(job.customer_properties as any)?.city ? " · " + (job.customer_properties as any).city : ""} · {d}d',
  },
]

for (const e of edits) {
  const n = text.split(e.old).length - 1
  if (n !== 1) fail(`ancla "${e.name}" encontrada ${n} veces (se esperaba 1). No se cambio nada.`)
}
for (const e of edits) text = text.replace(e.old, () => e.new)

const backupDir = path.join(os.tmpdir(), "impressive-backups")
fs.mkdirSync(backupDir, { recursive: true })
const backup = path.join(backupDir, "schedule-page.tsx." + Date.now() + ".bak")
fs.writeFileSync(backup, raw, "utf8")

let out = crlf ? text.replace(/\n/g, "\r\n") : text
if (hasBOM) out = "﻿" + out
fs.writeFileSync(FILE, out, "utf8")
console.log("schedule/page.tsx: OK (respaldo en " + backup + ")")
