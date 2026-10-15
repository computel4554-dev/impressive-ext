#!/usr/bin/env node
// Aplica a src/app/api/jobs/[id]/route.ts los cambios de Rodents / Rodents 3.
// Uso (desde la raiz del proyecto):  node scripts/patch-jobs-id.mjs
// Se puede correr varias veces: lo que ya esta aplicado lo salta. Guarda una copia de respaldo en la carpeta temporal.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const FILE = path.join(process.cwd(), "src", "app", "api", "jobs", "[id]", "route.ts")
if (!fs.existsSync(FILE)) {
  console.error("No encuentro " + FILE + "\nCorre este script desde la raiz del proyecto (impressive-ext).")
  process.exit(1)
}

const raw = fs.readFileSync(FILE)
const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
let text = raw.toString("utf8").replace(/^\uFEFF/, "")
if (text.includes("\uFFFD")) {
  console.error("El archivo tiene caracteres invalidos (no es UTF-8 limpio). Abrelo en VS Code, guardalo como UTF-8 y vuelve a correr.")
  process.exit(1)
}
const eol = text.includes("\r\n") ? "\r\n" : "\n"
text = text.replace(/\r\n/g, "\n")

const backup = path.join(os.tmpdir(), "jobs-id-route.backup." + Date.now() + ".ts")
fs.writeFileSync(backup, raw)

const log = []
const warn = []

// ---------- utilidades ----------
function matchBrace(t, open) {
  let depth = 0
  for (let i = open; i < t.length; i++) {
    const c = t[i], n = t[i + 1]
    if (c === "/" && n === "/") { i = t.indexOf("\n", i); if (i === -1) break; continue }
    if (c === "/" && n === "*") { i = t.indexOf("*/", i + 2) + 1; continue }
    if (c === '"' || c === "'" || c === "`") {
      const q = c; i++
      while (i < t.length && t[i] !== q) { if (t[i] === "\\") i++; i++ }
      continue
    }
    if (c === "{") depth++
    else if (c === "}") { depth--; if (depth === 0) return i }
  }
  return -1
}
function matchParen(t, open) {
  let depth = 0
  for (let i = open; i < t.length; i++) {
    if (t[i] === "(") depth++
    else if (t[i] === ")") { depth--; if (depth === 0) return i }
  }
  return -1
}

// ---------- 1) import ----------
const IMPORT = 'import { addDaysLA } from "@/lib/la-time"'
if (text.includes(IMPORT)) log.push("= import de la-time: ya estaba")
else {
  const lines = text.split("\n")
  let last = -1
  lines.forEach((l, i) => { if (/^import\s/.test(l)) last = i })
  lines.splice(last + 1, 0, IMPORT)
  text = lines.join("\n")
  log.push("+ import de la-time")
}

// ---------- 2) select de currentJob ----------
if (text.includes('"status, service_types, technician_id')) log.push("= select de currentJob: ya estaba")
else if (text.includes('"status, technician_id,')) {
  text = text.replace('"status, technician_id,', '"status, service_types, technician_id,')
  log.push("+ select de currentJob (service_types)")
} else if (text.includes('"technician_id, scheduled_at, job_number,')) {
  text = text.replace('"technician_id, scheduled_at, job_number,', '"status, service_types, technician_id, scheduled_at, job_number,')
  log.push("+ select de currentJob (status, service_types)")
} else warn.push("No encontre el select de currentJob. Agrega 'status, service_types,' al inicio a mano.")

// ---------- 3) createFollowUpJob ----------
const NEW_FN = `async function createFollowUpJob(
  supabase: any,
  currentJob: any,
  daysAhead: number,
  serviceType: string,
  notes: string,
  baseDate?: Date
) {
  try {
    const base = baseDate || new Date(currentJob.scheduled_at || new Date())
    const followUpDate = addDaysLA(base, daysAhead, 8, 0)

    const { data: newJob, error } = await supabase.from("jobs").insert({
      customer_id: currentJob.customer_id,
      property_id: currentJob.property_id,
      technician_id: currentJob.technician_id,
      service_type: serviceType,
      service_types: [serviceType],
      status: "scheduled",
      priority: "normal",
      scheduled_at: followUpDate.toISOString(),
      estimated_duration_min: 60,
      office_notes: notes,
    }).select("id,job_number").single()

    if (error) console.error("Follow-up insert error:", error.message)

    if (newJob) {
      // Sync to Google Calendar
      const customerName = currentJob.customers?.name || ""
      const address = currentJob.customer_properties?.address || ""
      const techName = currentJob.technician?.users?.full_name

      await syncJobToCalendar({
        id: newJob.id,
        job_number: newJob.job_number,
        service_type: serviceType,
        scheduled_at: followUpDate.toISOString(),
        estimated_duration_min: 60,
        office_notes: notes,
        customer_name: customerName,
        address,
        technician_name: techName,
      })
    }

    return newJob
  } catch (err) {
    console.error("Follow-up job creation error:", err)
    return null
  }
}`

if (text.includes("baseDate?: Date")) log.push("= createFollowUpJob: ya estaba")
else {
  const start = text.indexOf("async function createFollowUpJob(")
  if (start === -1) warn.push("No encontre createFollowUpJob.")
  else {
    const p = matchParen(text, text.indexOf("(", start))
    const open = text.indexOf("{", p)
    const end = matchBrace(text, open)
    if (p === -1 || open === -1 || end === -1) warn.push("No pude delimitar createFollowUpJob.")
    else {
      text = text.slice(0, start) + NEW_FN + text.slice(end + 1)
      log.push("+ createFollowUpJob reemplazada")
    }
  }
}

// ---------- 4) bloque de completado ----------
const NEW_BLOCK = `if (status === "completed" && previousStatus !== "completed") {
      const jobNumber = currentJob?.job_number || ""
      const completedTypes: string[] = body.service_types?.length
        ? body.service_types
        : (currentJob?.service_types?.length ? currentJob.service_types : [finalServiceType])
      const baseJob = { ...currentJob, technician_id: technician_id || currentJob?.technician_id }
      const now = new Date()

      // Rodents -> 1 Rodent Follow Up, 4 dias despues
      if (completedTypes.includes("rodents")) {
        const { data: existing } = await supabase
          .from("jobs")
          .select("id")
          .eq("customer_id", currentJob?.customer_id)
          .eq("service_type", "rodent_follow_up")
          .ilike("office_notes", \`%4-day follow-up from job \${jobNumber}%\`)
          .limit(1)

        if (!existing || existing.length === 0) {
          await createFollowUpJob(
            supabase, baseJob, 4, "rodent_follow_up",
            \`Auto 4-day follow-up from job \${jobNumber} (Rodents).\`, now
          )
        }
      }

      // Rodents 3 -> 3 Rodent Follow Up, a +7, +14 y +21 dias
      if (completedTypes.includes("rodents_3")) {
        const { data: existing } = await supabase
          .from("jobs")
          .select("id")
          .eq("customer_id", currentJob?.customer_id)
          .ilike("office_notes", \`%Rodents 3 follow-up%from job \${jobNumber}%\`)
          .limit(1)

        if (!existing || existing.length === 0) {
          const offsets = [7, 14, 21]
          for (let i = 0; i < offsets.length; i++) {
            await createFollowUpJob(
              supabase, baseJob, offsets[i], "rodent_follow_up",
              \`Auto Rodents 3 follow-up \${i + 1} of 3 from job \${jobNumber}.\`, now
            )
          }
        }
      }

      // Pest control -> seguimiento a los 6 meses (sin cambios)
      if (finalServiceType === "pest_control") {
        const sixMonthsLater = new Date(currentJob?.scheduled_at || now)
        sixMonthsLater.setDate(sixMonthsLater.getDate() + 160)
        const { data: existing } = await supabase
          .from("jobs")
          .select("id")
          .eq("customer_id", currentJob?.customer_id)
          .eq("service_type", "pest_control")
          .gte("scheduled_at", sixMonthsLater.toISOString())
          .neq("id", params.id)
          .limit(1)

        if (!existing || existing.length === 0) {
          await createFollowUpJob(
            supabase, baseJob, 180, "pest_control",
            \`6-month follow-up from job \${jobNumber}. Semi-annual pest control service.\`
          )
        }
      }
    }`

if (text.includes("completedTypes")) log.push("= bloque de completado: ya estaba")
else {
  const m = /if \(status === "completed" && previousStatus !== "completed"\) \{/.exec(text)
  if (!m) warn.push('No encontre el bloque if (status === "completed" && previousStatus !== "completed").')
  else {
    const open = m.index + m[0].length - 1
    const end = matchBrace(text, open)
    if (end === -1) warn.push("No pude delimitar el bloque de completado.")
    else {
      text = text.slice(0, m.index) + NEW_BLOCK + text.slice(end + 1)
      log.push("+ bloque de completado reemplazado (Rodents, Rodents 3, pest control)")
    }
  }
}

// ---------- 5) arreglo de technician_id / status / office_notes ----------
if (text.includes('if ("technician_id" in body)')) log.push("= updateData (technician_id): ya estaba")
else {
  const re = /const updateData: any = \{ status, technician_id: technician_id \|\| null, office_notes \}/
  if (re.test(text)) {
    text = text.replace(re,
`const updateData: any = {}
    if (status !== undefined) updateData.status = status
    if ("technician_id" in body) updateData.technician_id = technician_id || null
    if (office_notes !== undefined) updateData.office_notes = office_notes`)
    log.push("+ updateData ya no borra technician_id ni office_notes")
  } else warn.push("No encontre la linea 'const updateData: any = { status, technician_id: ... }'. Revisala a mano.")
}

// ---------- 6) materiales obligatorios para tecnicos (servidor) ----------
if (text.includes("Materials required before completing this job")) log.push("= regla de materiales: ya estaba")
else if (!text.includes("requireRole(")) warn.push("Falta requireRole en este archivo; no agregue la regla de materiales del servidor. Corre primero scripts/protect-api.mjs.")
else {
  const pStart = text.indexOf("export async function PATCH")
  const anchor = "const { data: currentJob } = await supabase"
  const at = pStart === -1 ? -1 : text.indexOf(anchor, pStart)
  if (at === -1) warn.push("No encontre donde poner la regla de materiales.")
  else {
    const lineStart = text.lastIndexOf("\n", at) + 1
    const rule = `    if (status === "completed" && (auth as any).profile?.role === "technician") {
      const { count } = await supabase
        .from("job_materials")
        .select("id", { count: "exact", head: true })
        .eq("job_id", params.id)
      if (!count) {
        return NextResponse.json({ error: "Materials required before completing this job" }, { status: 400 })
      }
    }

`
    text = text.slice(0, lineStart) + rule + text.slice(lineStart)
    log.push("+ regla de materiales obligatorios para tecnicos")
  }
}

// ---------- escribir ----------
fs.writeFileSync(FILE, (hasBom ? "\uFEFF" : "") + text.replace(/\n/g, eol), "utf8")
console.log(log.join("\n"))
if (warn.length) console.log("\nAVISOS:\n" + warn.map((w) => " ! " + w).join("\n"))
console.log("\nRespaldo del archivo original: " + backup)
console.log(warn.length ? "\nRevisa los avisos antes de hacer deploy." : "\nListo. Ahora: npm run build")
process.exit(warn.length ? 2 : 0)