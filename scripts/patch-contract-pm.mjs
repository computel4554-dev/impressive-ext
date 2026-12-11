// patch-contract-pm.mjs  -  ImpressiveOps
// Under Contract PM (apartamentos): visitas mensuales SIEMPRE el 2do miercoles,
// sin duplicados, y que se renueven solas (al completar una visita se asegura 12 meses adelante).
//
// Cambios:
//  1) NUEVO src/lib/contract-pm.ts  -> ensureContractPmSchedule()
//  2) src/app/api/jobs/route.ts     -> al crear un trabajo Under Contract PM usa el helper (antes: +1 mes y "siguiente miercoles" = 3er miercoles)
//  3) src/app/api/jobs/[id]/route.ts -> al completar un Under Contract PM rellena los 12 meses siguientes
//
// Uso (desde la raiz del proyecto):  node scripts/patch-contract-pm.mjs
// Todo o nada, idempotente, conserva BOM y CRLF, respaldos en la carpeta temporal. Sale con codigo 2 si algo no coincide.

import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const MARK = "PATCH:contract-pm-v1"
const root = process.cwd()
const P = (...p) => path.join(root, ...p)

const FILES = {
  lib: P("src", "lib", "contract-pm.ts"),
  post: P("src", "app", "api", "jobs", "route.ts"),
  patch: P("src", "app", "api", "jobs", "[id]", "route.ts"),
  laTime: P("src", "lib", "la-time.ts"),
}

function fail(msg) {
  console.error("ERROR: " + msg)
  console.error("No se cambio ningun archivo.")
  process.exit(2)
}

function load(file) {
  if (!fs.existsSync(file)) fail("No existe " + path.relative(root, file))
  let raw = fs.readFileSync(file, "utf8")
  const bom = raw.charCodeAt(0) === 0xfeff
  if (bom) raw = raw.slice(1)
  const crlf = raw.includes("\r\n")
  return { file, bom, crlf, text: raw.replace(/\r\n/g, "\n") }
}

function dump(f) {
  let t = f.crlf ? f.text.replace(/\n/g, "\r\n") : f.text
  return (f.bom ? "﻿" : "") + t
}

function once(text, anchor, label) {
  const i = text.indexOf(anchor)
  if (i < 0) fail("No encontre el ancla (" + label + ")")
  if (text.indexOf(anchor, i + 1) >= 0) fail("El ancla aparece mas de una vez (" + label + ")")
  return i
}

// ---------- 1) nuevo lib ----------
const LIB = `// ${MARK}
// Under Contract PM (apartamentos): una visita al mes, siempre el 2do miercoles (hora del Pacifico).
import { laParts, laToDate, secondWednesday } from "@/lib/la-time"

export const CONTRACT_PM = "under_contract_pm"
export const CONTRACT_PM_MONTHS_AHEAD = 12

type ContractBase = {
  customer_id?: string | null
  property_id?: string | null
  technician_id?: string | null
  estimated_duration_min?: number | null
}

const monthKey = (y: number, m: number) => y * 12 + m

// Crea las visitas que falten en los proximos N meses despues del mes de \`from\`,
// el 2do miercoles a la misma hora (Pacifico) que \`from\`.
// Nunca duplica: si la propiedad ya tiene un Under Contract PM no cancelado en ese mes, lo salta.
export async function ensureContractPmSchedule(
  supabase: any,
  base: ContractBase,
  from: Date,
  monthsAhead: number = CONTRACT_PM_MONTHS_AHEAD
): Promise<number> {
  try {
    if (!base.customer_id || isNaN(from.getTime())) return 0
    const p = laParts(from)
    const rangeStart = laToDate(p.year, p.month + 1, 1, 0, 0)
    const rangeEnd = laToDate(p.year, p.month + monthsAhead + 1, 1, 0, 0)

    let q = supabase
      .from("jobs")
      .select("scheduled_at")
      .or(\`service_type.eq.\${CONTRACT_PM},service_types.cs.{\${CONTRACT_PM}}\`)
      .neq("status", "cancelled")
      .gte("scheduled_at", rangeStart.toISOString())
      .lt("scheduled_at", rangeEnd.toISOString())
    q = base.property_id
      ? q.eq("property_id", base.property_id)
      : q.eq("customer_id", base.customer_id).is("property_id", null)

    const { data: existing, error: qErr } = await q
    if (qErr) {
      console.error("Contract PM lookup error:", qErr.message)
      return 0
    }

    const taken = new Set<number>()
    for (const row of (existing || []) as { scheduled_at: string | null }[]) {
      if (!row.scheduled_at) continue
      const e = laParts(new Date(row.scheduled_at))
      taken.add(monthKey(e.year, e.month))
    }

    const rows: any[] = []
    for (let k = 1; k <= monthsAhead; k++) {
      const first = new Date(Date.UTC(p.year, p.month + k, 1))
      const y = first.getUTCFullYear()
      const m = first.getUTCMonth()
      if (taken.has(monthKey(y, m))) continue
      const when = laToDate(y, m, secondWednesday(y, m), p.hour, p.minute)
      rows.push({
        customer_id: base.customer_id,
        property_id: base.property_id || null,
        service_type: CONTRACT_PM,
        service_types: [CONTRACT_PM],
        status: "scheduled",
        priority: "normal",
        scheduled_at: when.toISOString(),
        estimated_duration_min: base.estimated_duration_min || 60,
        office_notes: "Under Contract PM - monthly visit (2nd Wednesday), auto-scheduled.",
        technician_id: base.technician_id || null,
      })
    }
    if (rows.length === 0) return 0

    const { error } = await supabase.from("jobs").insert(rows)
    if (error) {
      console.error("Contract PM insert error:", error.message)
      return 0
    }
    return rows.length
  } catch (err) {
    console.error("Contract PM schedule error:", err)
    return 0
  }
}
`

// ---------- verificaciones previas ----------
const laTime = load(FILES.laTime)
if (!laTime.text.includes("export function secondWednesday(") || !laTime.text.includes("export function laToDate(") || !laTime.text.includes("export function laParts("))
  fail("src/lib/la-time.ts no tiene secondWednesday / laToDate / laParts")

const post = load(FILES.post)
const patch = load(FILES.patch)
const libExists = fs.existsSync(FILES.lib)
const libDone = libExists && fs.readFileSync(FILES.lib, "utf8").includes(MARK)
if (libExists && !libDone) fail("Ya existe src/lib/contract-pm.ts pero no es de este parche")

const changes = []

// ---------- 2) POST /api/jobs ----------
if (post.text.includes(MARK)) {
  console.log("api/jobs/route.ts: ya estaba")
} else {
  let t = post.text
  const impA = 'import { addDaysLA, laParts } from "@/lib/la-time"\n'
  const ii = once(t, impA, "import la-time en api/jobs/route.ts")
  t = t.slice(0, ii + impA.length) + 'import { ensureContractPmSchedule } from "@/lib/contract-pm"\n' + t.slice(ii + impA.length)

  const startA = 'if (finalServiceTypes.includes("under_contract_pm")) {\n'
  const endA = "    // Rodent Bait Stations: 6 visitas en total"
  const s = once(t, startA, "bloque under_contract_pm en api/jobs/route.ts")
  const e = once(t, endA, "comentario Rodent Bait Stations en api/jobs/route.ts")
  if (e <= s) fail("Orden inesperado de bloques en api/jobs/route.ts")
  const oldBlock = t.slice(s, e)
  if (!oldBlock.includes("setMonth(") || !oldBlock.includes("daysToWed")) fail("El bloque under_contract_pm de api/jobs/route.ts no es el esperado")

  const newBlock =
`if (finalServiceTypes.includes("under_contract_pm") && scheduled_at) {
  // ${MARK}: visitas mensuales el 2do miercoles, 12 meses, sin duplicar meses ya agendados
  await ensureContractPmSchedule(
    supabase,
    { customer_id: customerId, property_id: propertyId, technician_id: technician_id || null, estimated_duration_min: parseInt(duration) || 60 },
    new Date(scheduled_at)
  )
}
`
  t = t.slice(0, s) + newBlock + t.slice(e)
  changes.push([post, t])
}

// ---------- 3) PATCH /api/jobs/[id] ----------
if (patch.text.includes(MARK)) {
  console.log("api/jobs/[id]/route.ts: ya estaba")
} else {
  let t = patch.text
  const impA = 'import { addDaysLA } from "@/lib/la-time"\n'
  const ii = once(t, impA, "import la-time en api/jobs/[id]/route.ts")
  t = t.slice(0, ii + impA.length) + 'import { ensureContractPmSchedule } from "@/lib/contract-pm"\n' + t.slice(ii + impA.length)

  const selA = '.select("status, service_types, technician_id, scheduled_at, job_number,'
  const si = once(t, selA, "select de currentJob en api/jobs/[id]/route.ts")
  t = t.slice(0, si) + '.select("status, service_types, technician_id, scheduled_at, estimated_duration_min, job_number,' + t.slice(si + selA.length)

  const pestA = "      // Pest control -> seguimiento a los 6 meses (sin cambios)\n"
  const pi = once(t, pestA, "comentario Pest control 6 meses en api/jobs/[id]/route.ts")
  const add =
`      // ${MARK}: Under Contract PM -> mantener 12 meses agendados (2do miercoles), sin duplicar
      if (completedTypes.includes("under_contract_pm") || finalServiceType === "under_contract_pm") {
        await ensureContractPmSchedule(
          supabase,
          {
            customer_id: currentJob?.customer_id,
            property_id: currentJob?.property_id,
            technician_id: baseJob.technician_id || null,
            estimated_duration_min: (currentJob as any)?.estimated_duration_min || 60,
          },
          new Date(currentJob?.scheduled_at || now)
        )
      }

`
  t = t.slice(0, pi) + add + t.slice(pi)
  changes.push([patch, t])
}

// ---------- escribir (todo o nada) ----------
if (libDone && changes.length === 0) {
  console.log("Nada que hacer: el parche ya estaba aplicado.")
  process.exit(0)
}

const bkDir = fs.mkdtempSync(path.join(os.tmpdir(), "patch-contract-pm-"))
for (const [f] of changes) fs.copyFileSync(f.file, path.join(bkDir, path.basename(path.dirname(f.file)).replace(/[\[\]]/g, "_") + "-" + path.basename(f.file)))

const written = []
try {
  if (!libDone) {
    fs.writeFileSync(FILES.lib, LIB, "utf8")
    written.push(FILES.lib)
    console.log("Creado: src/lib/contract-pm.ts")
  } else console.log("src/lib/contract-pm.ts: ya estaba")
  for (const [f, t] of changes) {
    fs.writeFileSync(f.file, dump({ ...f, text: t }), "utf8")
    written.push(f.file)
    console.log("Parchado: " + path.relative(root, f.file))
  }
} catch (err) {
  for (const [f] of changes) {
    const b = path.join(bkDir, path.basename(path.dirname(f.file)).replace(/[\[\]]/g, "_") + "-" + path.basename(f.file))
    if (fs.existsSync(b)) fs.copyFileSync(b, f.file)
  }
  if (!libDone && fs.existsSync(FILES.lib)) fs.unlinkSync(FILES.lib)
  fail("Fallo al escribir, se restauraron los respaldos: " + err.message)
}
console.log("Respaldos en: " + bkDir)
console.log("OK. Ahora: npm run build")
