#!/usr/bin/env node
// Servicio nuevo "Rodent Bait Stations": 6 visitas (la primera + 5 mas, cada 30 dias) al crear el trabajo.
// Uso (desde la raiz del proyecto):  node scripts/patch-bait-stations.mjs
// Antes hay que correr en Supabase:  ALTER TYPE service_type_enum ADD VALUE IF NOT EXISTS 'rodent_bait_stations';
// Se puede correr varias veces. Guarda copias de respaldo en la carpeta temporal.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const KEY = "rodent_bait_stations"
const LABEL = "Rodent Bait Stations"
const COLOR = "#B45309"
const COLOR_BG = "bg-amber-100 border-amber-600 text-amber-900"

const ROOT = process.cwd()
const D = (...p) => path.join(ROOT, "src", ...p)
const FILES = {
  config: D("lib", "service-config.ts"),
  newjob: D("app", "(dashboard)", "jobs", "new", "NewJobClient.tsx"),
  detail: D("app", "(dashboard)", "jobs", "[id]", "JobDetailClient.tsx"),
  myjobs: D("app", "(dashboard)", "my-jobs", "MyJobsClient.tsx"),
  api: D("app", "api", "jobs", "route.ts"),
}
const log = []
const warn = []
const stamp = Date.now()

function load(file, label) {
  if (!fs.existsSync(file)) { warn.push("No encuentro " + label + " (" + file + ")"); return null }
  const raw = fs.readFileSync(file)
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  let text = raw.toString("utf8").replace(/^﻿/, "")
  if (text.includes("�")) { warn.push(label + " no es UTF-8 limpio. Abrelo en VS Code y guardalo como UTF-8."); return null }
  const eol = text.includes("\r\n") ? "\r\n" : "\n"
  return { file, label, raw, hasBom, eol, text: text.replace(/\r\n/g, "\n"), original: text.replace(/\r\n/g, "\n") }
}
function save(st) {
  if (st.text === st.original) return
  const backup = path.join(os.tmpdir(), st.label.replace(/[^a-z0-9]+/gi, "_") + "." + stamp + ".bak")
  fs.writeFileSync(backup, st.raw)
  fs.writeFileSync(st.file, (st.hasBom ? "﻿" : "") + st.text.replace(/\n/g, st.eol), "utf8")
  log.push("  (respaldo de " + st.label + ": " + backup + ")")
}
function count(text, needle) { return needle ? text.split(needle).length - 1 : 0 }

// Duplica lineas existentes de rodents_cleaning_sanitizing con la clave nueva.
function cloneRecords(key, label, expected, okMsg) {
  const st = load(FILES[key], label)
  if (!st) return
  if (st.text.includes(KEY)) { log.push("= " + label + ": ya estaba"); return }
  const lines = st.text.split("\n")
  const out = []
  let n = 0
  for (const line of lines) {
    out.push(line)
    const m = /^(\s*)rodents_cleaning_sanitizing:\s*(.*?)(,?)\s*$/.exec(line)
    if (!m) continue
    n++
    const v = m[2]
    let nv
    if (/Rodents Cleaning\/Sanitizing/.test(v)) nv = JSON.stringify(LABEL)
    else if (/^["']#/.test(v)) nv = JSON.stringify(COLOR)
    else if (/^["']bg-/.test(v)) nv = JSON.stringify(COLOR_BG)
    else nv = v // emoji u otro valor: se copia igual
    out.push(m[1] + KEY + ": " + nv + m[3])
  }
  if (n !== expected) {
    warn.push(label + ": esperaba " + expected + " lineas de rodents_cleaning_sanitizing y encontre " + n + ". No se cambio nada en este archivo.")
    return
  }
  st.text = out.join("\n")
  save(st)
  log.push("+ " + label + ": " + okMsg)
}

function cloneArrayItem(key, label) {
  const st = load(FILES[key], label)
  if (!st) return
  if (st.text.includes(KEY)) { log.push("= " + label + ": ya estaba"); return }
  const re = /^(\s*)\{ value: "rodents_cleaning_sanitizing",[^\n]*\},?[ \t]*$/gm
  const ms = [...st.text.matchAll(re)]
  if (ms.length !== 1) {
    warn.push(label + ": esperaba 1 linea { value: \"rodents_cleaning_sanitizing\" ... } y encontre " + ms.length + ". No se cambio nada en este archivo.")
    return
  }
  const m = ms[0]
  const end = m.index + m[0].length
  const newLine = m[1] + '{ value: "' + KEY + '", label: "' + LABEL + '", color: "' + COLOR + '" },'
  st.text = st.text.slice(0, end) + "\n" + newLine + st.text.slice(end)
  save(st)
  log.push("+ " + label + ": servicio agregado a la lista")
}

// ---------- 1) servicio en las listas ----------
cloneRecords("config", "lib/service-config.ts", 4, "nombre, emoji, color y color de fondo")
cloneArrayItem("newjob", "jobs/new/NewJobClient.tsx")
cloneArrayItem("detail", "jobs/[id]/JobDetailClient.tsx")
cloneRecords("myjobs", "my-jobs/MyJobsClient.tsx", 1, "nombre del servicio")

// ---------- 2) api/jobs/route.ts: crear las 6 visitas ----------
{
  const st = load(FILES.api, "api/jobs/route.ts")
  if (st) {
    if (st.text.includes('"' + KEY + '"')) log.push("= api/jobs/route.ts: ya estaba")
    else {
      const errs = []
      const impAnchor = 'import { requireRole } from "@/lib/api-auth"'
      const retAnchor = "    return NextResponse.json({ success: true })"
      if (count(st.text, impAnchor) !== 1) errs.push("el import de requireRole")
      if (count(st.text, retAnchor) !== 1) errs.push("el return NextResponse.json({ success: true }) del POST")
      if (errs.length) warn.push("api/jobs/route.ts: no pude aplicar: " + errs.join("; ") + ". No se cambio nada en este archivo.")
      else {
        const block = [
          "    // Rodent Bait Stations: 6 visitas en total (esta + 5 mas, cada 30 dias)",
          '    if (finalServiceTypes.includes("rodent_bait_stations") && scheduled_at) {',
          "      const BAIT_VISITS = 6",
          "      const BAIT_INTERVAL_DAYS = 30",
          "      const firstVisit = new Date(scheduled_at)",
          "      const lp = laParts(firstVisit)",
          "      let baitTechName: string | undefined",
          "      if (technician_id) {",
          "        const { data: baitTech } = await supabase",
          '          .from("technicians").select("users(full_name)").eq("id", technician_id).single()',
          "        baitTechName = (baitTech?.users as any)?.full_name",
          "      }",
          '      await supabase.from("jobs").update({',
          '        office_notes: (office_notes ? office_notes + "\\n" : "") +',
          '          "Rodent Bait Stations visit 1 of " + BAIT_VISITS + " (visits 2-" + BAIT_VISITS + " auto-scheduled every " + BAIT_INTERVAL_DAYS + " days).",',
          '      }).eq("id", newJob.id)',
          "      for (let n = 2; n <= BAIT_VISITS; n++) {",
          "        const visitDate = addDaysLA(firstVisit, BAIT_INTERVAL_DAYS * (n - 1), lp.hour, lp.minute)",
          '        const visitNotes = "Auto Rodent Bait Stations visit " + n + " of " + BAIT_VISITS + " from job " + newJob.job_number + "."',
          '        const { data: visitJob, error: visitErr } = await supabase.from("jobs").insert({',
          "          customer_id: customerId,",
          "          property_id: propertyId,",
          '          service_type: "rodent_bait_stations",',
          '          service_types: ["rodent_bait_stations"],',
          '          status: "scheduled",',
          '          priority: priority || "normal",',
          "          scheduled_at: visitDate.toISOString(),",
          "          estimated_duration_min: parseInt(duration),",
          "          office_notes: visitNotes,",
          "          technician_id: technician_id || null,",
          '        }).select("id,job_number").single()',
          "        if (visitErr || !visitJob) {",
          '          console.error("Bait station visit insert error:", visitErr?.message)',
          "          continue",
          "        }",
          "        try {",
          "          const evId = await syncJobToCalendar({",
          "            id: visitJob.id,",
          "            job_number: visitJob.job_number,",
          '            service_type: "rodent_bait_stations",',
          "            scheduled_at: visitDate.toISOString(),",
          "            estimated_duration_min: parseInt(duration),",
          "            office_notes: visitNotes,",
          "            customer_name: customer_name.trim(),",
          "            address: address?.trim(),",
          "            technician_name: baitTechName,",
          "          })",
          '          if (evId) await supabase.from("jobs").update({ gcal_event_id: evId }).eq("id", visitJob.id)',
          "        } catch (e) {",
          '          console.error("Bait station calendar sync error:", e)',
          "        }",
          "      }",
          "    }",
          "",
        ].join("\n")
        let t = st.text
        const ri = t.indexOf(retAnchor)
        t = t.slice(0, ri) + block + t.slice(ri)
        t = t.replace(impAnchor, () => impAnchor + '\nimport { addDaysLA, laParts } from "@/lib/la-time"')
        st.text = t
        save(st)
        log.push("+ api/jobs/route.ts: al crear el servicio se generan 6 visitas (cada 30 dias)")
      }
    }
  }
}

console.log(log.join("\n"))
if (warn.length) console.log("\nAVISOS:\n" + warn.map((w) => " ! " + w).join("\n"))
console.log(warn.length ? "\nRevisa los avisos antes de hacer deploy." : "\nListo. Ahora: npm run build")
process.exit(warn.length ? 2 : 0)
