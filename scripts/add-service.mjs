#!/usr/bin/env node
// Agrega uno o varios servicios nuevos a ImpressiveOps en un solo paso.
//
// Uso (desde la raiz del proyecto):
//   node scripts/add-service.mjs "Second Opinion Termite Estimate"
//   node scripts/add-service.mjs "Servicio Uno" "Servicio Dos" "Servicio Tres"
//   node scripts/add-service.mjs "Servicio" --emoji 🔍 --color sky      (opcional, para 1 servicio)
//   node scripts/add-service.mjs "Servicio" --dry-run                   (solo muestra, no escribe)
//
// Que hace:
//   - Genera la clave interna (snake_case) a partir del nombre
//   - Edita: src/lib/service-config.ts, NewJobClient.tsx, JobDetailClient.tsx, MyJobsClient.tsx
//   - Imprime el SQL que hay que correr en Supabase (enum service_type_enum)
//   - Escribe siempre en UTF-8 (sin el problema de codificacion de PowerShell)
//   - Si un servicio ya existe en un archivo, lo salta (se puede correr dos veces sin dañar nada)

import fs from "node:fs"
import path from "node:path"

const ROOT = process.cwd()

const FILES = {
  config: path.join(ROOT, "src", "lib", "service-config.ts"),
  newJob: path.join(ROOT, "src", "app", "(dashboard)", "jobs", "new", "NewJobClient.tsx"),
  jobDetail: path.join(ROOT, "src", "app", "(dashboard)", "jobs", "[id]", "JobDetailClient.tsx"),
  myJobs: path.join(ROOT, "src", "app", "(dashboard)", "my-jobs", "MyJobsClient.tsx"),
}

// Paleta: nombre de Tailwind -> color hex (para el color del calendario/botones)
const PALETTE = {
  sky:     { hex: "#0EA5E9", bg: "bg-sky-100 border-sky-500 text-sky-900" },
  rose:    { hex: "#E11D48", bg: "bg-rose-100 border-rose-500 text-rose-900" },
  lime:    { hex: "#65A30D", bg: "bg-lime-100 border-lime-600 text-lime-900" },
  fuchsia: { hex: "#C026D3", bg: "bg-fuchsia-100 border-fuchsia-500 text-fuchsia-900" },
  teal:    { hex: "#0D9488", bg: "bg-teal-100 border-teal-500 text-teal-900" },
  orange:  { hex: "#EA580C", bg: "bg-orange-100 border-orange-500 text-orange-900" },
  indigo:  { hex: "#4F46E5", bg: "bg-indigo-100 border-indigo-500 text-indigo-900" },
  amber:   { hex: "#D97706", bg: "bg-amber-100 border-amber-500 text-amber-900" },
  cyan:    { hex: "#0891B2", bg: "bg-cyan-100 border-cyan-500 text-cyan-900" },
  emerald: { hex: "#059669", bg: "bg-emerald-100 border-emerald-500 text-emerald-900" },
  violet:  { hex: "#7C3AED", bg: "bg-violet-100 border-violet-500 text-violet-900" },
  slate:   { hex: "#64748B", bg: "bg-slate-100 border-slate-400 text-slate-700" },
}
const PALETTE_NAMES = Object.keys(PALETTE)

// ---------- argumentos ----------
const args = process.argv.slice(2)
const flags = { dryRun: false, emoji: null, color: null }
const labels = []
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (a === "--dry-run") flags.dryRun = true
  else if (a === "--emoji") flags.emoji = args[++i]
  else if (a === "--color") flags.color = (args[++i] || "").toLowerCase()
  else labels.push(a.trim())
}

if (labels.length === 0) {
  console.error('Falta el nombre del servicio. Ejemplo:\n  node scripts/add-service.mjs "Second Opinion Termite Estimate"')
  process.exit(1)
}
if (flags.color && !PALETTE[flags.color]) {
  console.error(`Color "${flags.color}" no valido. Opciones: ${PALETTE_NAMES.join(", ")}`)
  process.exit(1)
}
if ((flags.emoji || flags.color) && labels.length > 1) {
  console.error("--emoji y --color solo se pueden usar cuando agregas UN servicio a la vez.")
  process.exit(1)
}

// ---------- utilidades ----------
function toKey(label) {
  return label
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

function hashIndex(str, mod) {
  let h = 0
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % mod
}

function readFile(file) {
  if (!fs.existsSync(file)) {
    console.error(`No encuentro el archivo: ${path.relative(ROOT, file)}\nCorre este script desde la raiz del proyecto (la carpeta impressive-ext).`)
    process.exit(1)
  }
  const raw = fs.readFileSync(file)
  const hasBom = raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  const text = raw.toString("utf8").replace(/^﻿/, "")
  // Si el archivo no es UTF-8 valido, avisamos en vez de dañarlo mas
  if (text.includes("�")) {
    console.error(`El archivo ${path.relative(ROOT, file)} tiene caracteres invalidos (no es UTF-8 limpio). Abrelo en VS Code, guardalo como UTF-8 y vuelve a correr.`)
    process.exit(1)
  }
  return { text, hasBom, eol: text.includes("\r\n") ? "\r\n" : "\n" }
}

// Encuentra el bloque `declaracion ... = [ ... ]` o `{ ... }` y devuelve la posicion del cierre
function findBlockClose(text, declRegex) {
  const m = declRegex.exec(text)
  if (!m) return null
  let i = m.index + m[0].length
  // saltar hasta el primer [ o { despues del "="
  const eq = text.indexOf("=", m.index + m[0].length - 1)
  i = eq === -1 ? i : eq + 1
  while (i < text.length && text[i] !== "[" && text[i] !== "{") i++
  const open = text[i]
  const close = open === "[" ? "]" : "}"
  let depth = 0
  let inStr = null
  for (; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      if (c === "\\") i++
      else if (c === inStr) inStr = null
      continue
    }
    if (c === '"' || c === "'" || c === "`") { inStr = c; continue }
    if (c === open) depth++
    else if (c === close) {
      depth--
      if (depth === 0) return i
    }
  }
  return null
}

function insertBeforeClose(text, closeIdx, lines, eol) {
  // retroceder para insertar justo despues de la ultima entrada (antes de espacios/saltos finales)
  let j = closeIdx
  while (j > 0 && /\s/.test(text[j - 1])) j--
  // asegurar coma al final de la ultima entrada
  let before = text.slice(0, j)
  if (!before.endsWith(",") && !/[\[{]$/.test(before)) before += ","
  const insertion = lines.map((l) => eol + l).join("")
  return before + insertion + eol + text.slice(closeIdx)
}

// ---------- plan por archivo ----------
const jobs = []
for (const label of labels) {
  const key = toKey(label)
  if (!key) { console.error(`Nombre invalido: "${label}"`); process.exit(1) }
  const colorName = flags.color || PALETTE_NAMES[hashIndex(key, PALETTE_NAMES.length)]
  const color = PALETTE[colorName]
  jobs.push({ label, key, emoji: flags.emoji || "📋", colorName, color })
}

const state = {}
for (const [name, file] of Object.entries(FILES)) state[name] = { file, ...readFile(file), changed: false }

const report = []

function addTo(name, declRegex, makeLines, svc, what) {
  const st = state[name]
  const keyRegex = new RegExp(`["']?\\b${svc.key}\\b["']?\\s*[:,]`)
  const closeIdx = findBlockClose(st.text, declRegex)
  if (closeIdx === null) {
    report.push({ ok: false, msg: `NO pude encontrar ${what} en ${path.relative(ROOT, st.file)} (la estructura del archivo cambio). Agrega "${svc.key}" a mano ahi.` })
    return
  }
  // ¿ya existe dentro del bloque?
  const blockStart = declRegex.exec(st.text).index
  const block = st.text.slice(blockStart, closeIdx)
  if (keyRegex.test(block)) {
    report.push({ ok: true, skipped: true, msg: `${svc.key} ya estaba en ${what} (${path.basename(st.file)}), lo salto.` })
    return
  }
  st.text = insertBeforeClose(st.text, closeIdx, makeLines(svc), st.eol)
  st.changed = true
  report.push({ ok: true, msg: `+ ${svc.key} en ${what} (${path.basename(st.file)})` })
}

for (const svc of jobs) {
  const pad = (s) => s
  addTo("config", /export const serviceLabels\b/, (s) => [`  ${s.key}: ${JSON.stringify(s.label)},`], svc, "serviceLabels")
  addTo("config", /export const serviceEmojis\b/, (s) => [`  ${s.key}: ${JSON.stringify(s.emoji)},`], svc, "serviceEmojis")
  addTo("config", /export const serviceColors\b/, (s) => [`  ${s.key}: ${JSON.stringify(s.color.hex)},`], svc, "serviceColors")
  addTo("config", /export const serviceColorsBg\b/, (s) => [`  ${s.key}: ${JSON.stringify(s.color.bg)},`], svc, "serviceColorsBg")
  addTo("newJob", /const serviceTypes\b/, (s) => [`  { value: ${JSON.stringify(s.key)}, label: ${JSON.stringify(s.label)}, color: ${JSON.stringify(s.color.hex)} },`], svc, "la lista de New Job")
  addTo("jobDetail", /const serviceTypes\b/, (s) => [`  { value: ${JSON.stringify(s.key)}, label: ${JSON.stringify(s.label)}, color: ${JSON.stringify(s.color.hex)} },`], svc, "la lista de Job Detail")
  addTo("myJobs", /const serviceLabels\b/, (s) => [`  ${s.key}: ${JSON.stringify(s.label)},`], svc, "las etiquetas de My Jobs")
}

// ---------- escribir ----------
const failed = report.filter((r) => !r.ok)
if (!flags.dryRun) {
  for (const st of Object.values(state)) {
    if (st.changed) fs.writeFileSync(st.file, (st.hasBom ? "﻿" : "") + st.text, "utf8")
  }
}

console.log(flags.dryRun ? "\n--- DRY RUN (no se escribio nada) ---" : "")
for (const r of report) console.log((r.ok ? "  " : "  ! ") + r.msg)

console.log("\nServicios:")
for (const s of jobs) console.log(`  ${s.emoji}  ${s.label}  ->  clave: ${s.key}  (color ${s.colorName} ${s.color.hex})`)

console.log("\n=== PASO OBLIGATORIO: corre esto en Supabase > SQL Editor ===\n")
for (const s of jobs) console.log(`ALTER TYPE service_type_enum ADD VALUE IF NOT EXISTS '${s.key}';`)

console.log("\nDespues: npm run build  ->  git add -A  ->  git commit  ->  git push  ->  vercel --prod")
if (failed.length) {
  console.log("\nATENCION: hubo pasos que no se pudieron aplicar solos (marcados con !). Revisalos arriba.")
  process.exit(2)
}
