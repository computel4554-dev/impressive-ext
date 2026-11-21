// patch-fumigation-rules.mjs
// Reglas de fumigacion (confirmadas por Alonso):
//  - $36 por M (1,000 pies cubicos), redondeado hacia arriba. Minimo 25 M = $900.
//  - El tent size se escribe en M (30 = 30,000 pies cubicos); 1000 o mas se toma como pies cubicos.
//  - Al sub-contratista se le suma el cargo de gobierno de $8 en todo trabajo.
//  - Lunes a jueves: 9:30 AM, 2.5 dias. Viernes, sabado y domingo: 8:30 AM, 3.5 dias.
//    (convencion de la app: 1 dia = 480 min -> 2.5 dias = 1200, 3.5 dias = 1680)
// Todo o nada, idempotente, respaldos en la carpeta temporal, conserva BOM y CRLF.
// Uso (desde la raiz del proyecto): node patch-fumigation-rules.mjs
import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const MARKER = "PATCH:fumigation-rules-v2"
const MARKER_LIB = "PATCH:fumigation-rules-v3"
const root = process.cwd()

function fail(msg) {
  console.error("ERROR: " + msg)
  console.error("No se modifico ningun archivo.")
  process.exit(2)
}

function load(rel) {
  const abs = path.join(root, rel)
  if (!fs.existsSync(abs)) fail("No existe " + rel + " (corre el script desde la raiz del proyecto)")
  let raw = fs.readFileSync(abs, "utf8")
  const bom = raw.charCodeAt(0) === 0xfeff
  if (bom) raw = raw.slice(1)
  const crlf = raw.includes("\r\n")
  const text = raw.replace(/\r\n/g, "\n")
  return { rel, abs, bom, crlf, text, original: fs.readFileSync(abs) }
}

function serialize(f, text) {
  let out = f.crlf ? text.replace(/\n/g, "\r\n") : text
  if (f.bom) out = "﻿" + out
  return out
}

const changes = [] // { file, newText }
const skipped = []

// ---------- 1. src/lib/fumigation.ts ----------
{
  const f = load("src/lib/fumigation.ts")
  if (f.text.includes(MARKER_LIB)) skipped.push(f.rel)
  else {
    for (const a of ["export function fumigationCost", "export function fumigationSlot", "FUMIGATION_RATE_OVER_MIN"]) {
      if (!f.text.includes(a)) fail(f.rel + ": no se encontro el ancla '" + a + "'")
    }
    const newText = [
      "// " + MARKER_LIB,
      "// Precio que se le debe al subcontratista por una fumigacion.",
      "// Se mide en miles de pies cubicos (M), redondeado hacia arriba, a $36 por M.",
      "// Hasta 25 M se paga el minimo de $900 (25 M x $36). Arriba de 25 M, M x $36.",
      "// A todo trabajo se le suma el cargo de gobierno de $8.",
      "// Tent size: la oficina lo escribe en M (30 = 30,000 pies cubicos). Si el numero es 1000 o mas, se toma como pies cubicos.",
      "export const FUMIGATION_MIN_M = 25",
      "export const FUMIGATION_RATE = 36",
      "export const FUMIGATION_MIN_CHARGE = FUMIGATION_MIN_M * FUMIGATION_RATE",
      "export const FUMIGATION_RATE_OVER_MIN = FUMIGATION_RATE",
      "export const FUMIGATION_GOV_FEE = 8",
      "",
      "export function tentSizeToM(size: number) {",
      "  if (!(size > 0)) return 0",
      "  return Math.ceil(size < 1000 ? size : size / 1000)",
      "}",
      "",
      "export function fumigationCost(tentSize: number) {",
      "  const m = Math.max(1, tentSizeToM(tentSize))",
      "  const base = m <= FUMIGATION_MIN_M ? FUMIGATION_MIN_CHARGE : m * FUMIGATION_RATE",
      "  const baseLabel = m < FUMIGATION_MIN_M",
      "    ? m + \" M, minimum $\" + FUMIGATION_MIN_CHARGE",
      "    : m + \" M x $\" + FUMIGATION_RATE",
      "  return {",
      "    m,",
      "    base,",
      "    govFee: FUMIGATION_GOV_FEE,",
      "    amount: base + FUMIGATION_GOV_FEE,",
      "    label: baseLabel + \" + $\" + FUMIGATION_GOV_FEE + \" gov fee\",",
      "  }",
      "}",
      "",
      "// Horario fijo de fumigacion. Siempre se entrega a las 12:00 PM (se restablecen gas y servicios).",
      "// Lunes a jueves: 9:30 AM, 2.5 dias. Viernes, sabado y domingo: 8:30 AM, 3.5 dias.",
      "// Duracion en minutos con la convencion de la app (1 dia = 480 min).",
      "export const FUMIGATION_DURATION_MON_THU = \"1200\"",
      "export const FUMIGATION_DURATION_FRI_SUN = \"1680\"",
      "",
      "export function fumigationSlot(dateStr: string): { time: string; duration: string } | null {",
      "  if (!dateStr) return null",
      "  const dow = new Date(dateStr + \"T12:00:00Z\").getUTCDay()",
      "  if (Number.isNaN(dow)) return null",
      "  if (dow >= 1 && dow <= 4) return { time: \"09:30\", duration: FUMIGATION_DURATION_MON_THU }",
      "  return { time: \"08:30\", duration: FUMIGATION_DURATION_FRI_SUN }",
      "}",
      "",
    ].join("\n")
    changes.push({ file: f, newText })
  }
}

// ---------- 2. Opciones de duracion 2.5 y 3.5 dias ----------
function addDurationOptions(rel) {
  const f = load(rel)
  if (f.text.includes(MARKER) || f.text.includes('value="1200">2.5 days')) { skipped.push(f.rel); return }
  let t = f.text
  const re2 = /^([ \t]*)<option value="960">2 days<\/option>[ \t]*$/m
  const re3 = /^([ \t]*)<option value="1440">3 days<\/option>[ \t]*$/m
  const m2 = t.match(re2)
  const m3 = t.match(re3)
  if (!m2) fail(rel + ": no se encontro la opcion '2 days' (960)")
  if (!m3) fail(rel + ": no se encontro la opcion '3 days' (1440)")
  t = t.replace(re2, (line, ind) => line + "\n" + ind + '<option value="1200">2.5 days</option>{/* ' + MARKER + " */}")
  t = t.replace(re3, (line, ind) => line + "\n" + ind + '<option value="1680">3.5 days</option>')
  changes.push({ file: f, newText: t })
}
addDurationOptions("src/app/(dashboard)/jobs/new/NewJobClient.tsx")
addDurationOptions("src/app/(dashboard)/jobs/[id]/JobDetailClient.tsx")

// ---------- 2b. Etiqueta del tent size en M ----------
function relabelTentSize(rel) {
  const f = load(rel)
  if (f.text.includes("Tent Size (M = 1,000 cu ft)")) { skipped.push(f.rel + " [label]"); return }
  const anchor = "Tent Size (cubic feet)</label>"
  const count = f.text.split(anchor).length - 1
  if (count !== 1) fail(rel + ": se esperaba 1 etiqueta 'Tent Size (cubic feet)' y hay " + count)
  const prev = changes.find(c => c.file.rel === rel)
  const base = prev ? prev.newText : f.text
  const newText = base.replace(anchor, "Tent Size (M = 1,000 cu ft)</label>")
  if (prev) prev.newText = newText
  else changes.push({ file: f, newText })
}
relabelTentSize("src/app/(dashboard)/jobs/new/NewJobClient.tsx")
relabelTentSize("src/app/(dashboard)/jobs/[id]/JobDetailClient.tsx")

{
  const f = load("src/app/(dashboard)/my-jobs/MyJobsClient.tsx")
  const anchor = '{Number(job.tent_size_cuft).toLocaleString("en-US")} cu ft</p>'
  if (f.text.includes(MARKER)) skipped.push(f.rel)
  else {
    const count = f.text.split(anchor).length - 1
    if (count !== 1) fail(f.rel + ": se esperaba 1 ancla del tent size y hay " + count)
    const newText = f.text.replace(anchor,
      '{Number(job.tent_size_cuft) < 1000 ? job.tent_size_cuft + " M (" + (Number(job.tent_size_cuft) * 1000).toLocaleString("en-US") + " cu ft)" : Number(job.tent_size_cuft).toLocaleString("en-US") + " cu ft"}{/* ' + MARKER + ' */}</p>')
    changes.push({ file: f, newText })
  }
}

// ---------- 3. Calendario: mostrar 2.5d / 3.5d ----------
{
  const f = load("src/app/(dashboard)/schedule/page.tsx")
  if (f.text.includes(MARKER)) skipped.push(f.rel)
  else {
    const anchor = "const d = Math.round((job.estimated_duration_min || 480) / 480)"
    const count = f.text.split(anchor).length - 1
    if (count !== 1) fail(f.rel + ": se esperaba 1 ancla del contador de dias y hay " + count)
    const newText = f.text.replace(anchor,
      "const d = Math.round((job.estimated_duration_min || 480) / 240) / 2 // " + MARKER)
    changes.push({ file: f, newText })
  }
}

// ---------- Escribir (todo o nada) ----------
if (changes.length === 0) {
  console.log("Nada que hacer: el parche ya estaba aplicado.")
  process.exit(0)
}
const stamp = new Date().toISOString().replace(/[:.]/g, "-")
const backupDir = path.join(os.tmpdir(), "impressiveops-backups", "fumigation-rules-" + stamp)
fs.mkdirSync(backupDir, { recursive: true })
for (const c of changes) {
  const dest = path.join(backupDir, c.file.rel.replace(/[\\/]/g, "__"))
  fs.writeFileSync(dest, c.file.original)
}
const written = []
try {
  for (const c of changes) {
    fs.writeFileSync(c.file.abs, serialize(c.file, c.newText), "utf8")
    written.push(c)
  }
} catch (e) {
  for (const c of written) fs.writeFileSync(c.file.abs, c.file.original)
  fail("fallo al escribir (" + e.message + "); se restauraron los archivos")
}
for (const c of changes) console.log("OK  " + c.file.rel)
for (const s of skipped) console.log("--  " + s + " (ya estaba)")
console.log("Respaldos en: " + backupDir)
