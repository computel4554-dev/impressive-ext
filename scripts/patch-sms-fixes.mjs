// patch-sms-fixes.mjs  (PATCH:sms-fixes-v1)
// 1) Corrige el texto falso de "rescheduled": antes, cada vez que alguien daba Save en un trabajo
//    (notas, estado, monto...), la app comparaba la fecha como TEXTO ("...000Z" vs "...+00:00"),
//    creia que habia cambiado y le mandaba al tecnico "has been rescheduled". Ahora compara la hora
//    real y solo avisa si cambio 1 minuto o mas.
// 2) Agrega "Reply STOP to opt out." a los textos de trabajo asignado y reprogramado
//    (asi coinciden con los ejemplos aprobados en la campana de Twilio).
// Todo o nada, idempotente, conserva BOM y CRLF, respaldos en la carpeta temporal, sale con codigo 2 si algo no coincide.
// Uso (desde la raiz del proyecto):  node scripts/patch-sms-fixes.mjs

import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const MARK = "PATCH:sms-fixes-v1"
const ROOT = process.cwd()

function fail(msg) {
  console.error("ERROR: " + msg)
  console.error("No se cambio ningun archivo.")
  process.exit(2)
}
if (!fs.existsSync(path.join(ROOT, "package.json")) || !fs.existsSync(path.join(ROOT, "src", "app"))) {
  fail("Corre este script desde la raiz del proyecto (C:\\Users\\Workstation\\impressive-ext).")
}

function readFmt(rel) {
  const abs = path.join(ROOT, rel)
  if (!fs.existsSync(abs)) fail("No se encontro " + rel)
  let text = fs.readFileSync(abs).toString("utf8")
  const bom = text.charCodeAt(0) === 0xfeff
  if (bom) text = text.slice(1)
  const crlf = text.includes("\r\n")
  return { abs, text: text.replace(/\r\n/g, "\n"), bom, crlf }
}
function serialize(text, bom, crlf) {
  let out = text
  if (crlf) out = out.replace(/\n/g, "\r\n")
  return (bom ? "\ufeff" : "") + out
}

const plan = [
  {
    rel: "src/app/api/jobs/[id]/route.ts",
    edits: [{
      find: "        } else if (scheduled_at !== currentJob?.scheduled_at) {\n",
      replace:
        "        } else if (\n" +
        "          // " + MARK + ": comparar la hora real, no el texto (antes cada Save mandaba \"rescheduled\")\n" +
        "          !currentJob?.scheduled_at ||\n" +
        "          Math.abs(new Date(scheduled_at).getTime() - new Date(currentJob.scheduled_at).getTime()) >= 60000\n" +
        "        ) {\n",
    }],
  },
  {
    rel: "src/lib/sms.ts",
    edits: [
      {
        find: "at ${address}. Date: ${date} at ${time}. Check the app for details.`",
        replace: "at ${address}. Date: ${date} at ${time}. Check the app for details. Reply STOP to opt out.` // " + MARK,
      },
      {
        find: "has been rescheduled to ${date} at ${time}. Check the app for details.`",
        replace: "has been rescheduled to ${date} at ${time}. Check the app for details. Reply STOP to opt out.` // " + MARK,
      },
    ],
  },
  {
    rel: "src/app/api/jobs/route.ts",
    edits: [{
      find: "Date: ${dateStr} at ${timeStr}.`)",
      replace: "Date: ${dateStr} at ${timeStr}. Reply STOP to opt out.`) // " + MARK,
    }],
  },
]

// fase 1: validar todo
const writes = []
let already = 0
for (const step of plan) {
  const f = readFmt(step.rel)
  if (f.text.includes(MARK)) { already++; continue }
  let text = f.text
  for (const e of step.edits) {
    const n = text.split(e.find).length - 1
    if (n !== 1) fail("Ancla en " + step.rel + " encontrada " + n + " veces (se esperaba 1): " + JSON.stringify(e.find))
    text = text.replace(e.find, () => e.replace)
  }
  writes.push({ rel: step.rel, abs: f.abs, data: serialize(text, f.bom, f.crlf) })
}
if (writes.length === 0) {
  console.log("Nada que hacer: el parche " + MARK + " ya estaba aplicado (" + already + " archivos).")
  process.exit(0)
}
if (already) fail("El parche esta aplicado a medias (" + already + " de " + plan.length + " archivos). Revisa antes de seguir.")

// fase 2: respaldos
const stamp = new Date().toISOString().replace(/[:.]/g, "-")
const backupDir = path.join(os.tmpdir(), "impressive-backup-sms-fixes-" + stamp)
for (const w of writes) {
  const dest = path.join(backupDir, w.rel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(w.abs, dest)
}

// fase 3: escribir (con reversa si algo falla)
const done = []
try {
  for (const w of writes) { fs.writeFileSync(w.abs, w.data); done.push(w) }
} catch (e) {
  for (const w of done) { try { fs.copyFileSync(path.join(backupDir, w.rel), w.abs) } catch {} }
  fail("Fallo al escribir (" + e.message + "). Se restauraron los archivos.")
}

console.log("OK " + MARK)
for (const w of writes) console.log("  modificado  " + w.rel)
console.log("Respaldos: " + backupDir)
