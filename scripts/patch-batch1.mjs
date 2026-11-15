#!/usr/bin/env node
// Lote 1 (14 nov): notas del tecnico visibles, feriados USA, fumigacion (horario + precio + tent size), busqueda por ciudad (tecnicos).
// Uso (desde la raiz del proyecto):  node scripts/patch-batch1.mjs
// Todo o nada: si un archivo no coincide, no se cambia NADA. Se puede correr varias veces.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const stamp = Date.now()
const warn = []
const log = []
const pending = []

const NEW_FILES = {
  "src/lib/us-holidays.ts": "// Feriados federales de USA, calculados en codigo (sin servicios externos).\ntype Holiday = { date: string; name: string }\n\nfunction pad(n: number) { return String(n).padStart(2, \"0\") }\nfunction ymd(y: number, m0: number, d: number) { return y + \"-\" + pad(m0 + 1) + \"-\" + pad(d) }\n\n// n-esimo dia de la semana del mes (weekday 0=domingo). n = -1 para el ultimo.\nfunction nthWeekday(year: number, m0: number, weekday: number, n: number) {\n  if (n > 0) {\n    const first = new Date(Date.UTC(year, m0, 1)).getUTCDay()\n    return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7\n  }\n  const lastDay = new Date(Date.UTC(year, m0 + 1, 0)).getUTCDate()\n  const lastDow = new Date(Date.UTC(year, m0 + 1, 0)).getUTCDay()\n  return lastDay - ((lastDow - weekday + 7) % 7)\n}\n\nfunction holidaysOfYear(year: number): Holiday[] {\n  const list: Holiday[] = []\n  const fixed: [number, number, string][] = [\n    [0, 1, \"New Year's Day\"],\n    [5, 19, \"Juneteenth\"],\n    [6, 4, \"Independence Day\"],\n    [10, 11, \"Veterans Day\"],\n    [11, 25, \"Christmas Day\"],\n  ]\n  for (const [m0, d, name] of fixed) {\n    list.push({ date: ymd(year, m0, d), name })\n    const dow = new Date(Date.UTC(year, m0, d)).getUTCDay()\n    if (dow === 6) { const o = new Date(Date.UTC(year, m0, d - 1)); list.push({ date: ymd(o.getUTCFullYear(), o.getUTCMonth(), o.getUTCDate()), name: name + \" (observed)\" }) }\n    if (dow === 0) { const o = new Date(Date.UTC(year, m0, d + 1)); list.push({ date: ymd(o.getUTCFullYear(), o.getUTCMonth(), o.getUTCDate()), name: name + \" (observed)\" }) }\n  }\n  list.push({ date: ymd(year, 0, nthWeekday(year, 0, 1, 3)), name: \"Martin Luther King Jr. Day\" })\n  list.push({ date: ymd(year, 1, nthWeekday(year, 1, 1, 3)), name: \"Presidents' Day\" })\n  list.push({ date: ymd(year, 4, nthWeekday(year, 4, 1, -1)), name: \"Memorial Day\" })\n  list.push({ date: ymd(year, 8, nthWeekday(year, 8, 1, 1)), name: \"Labor Day\" })\n  list.push({ date: ymd(year, 9, nthWeekday(year, 9, 1, 2)), name: \"Columbus Day\" })\n  list.push({ date: ymd(year, 10, nthWeekday(year, 10, 4, 4)), name: \"Thanksgiving\" })\n  return list\n}\n\nconst cache = new Map<number, Map<string, string>>()\n\nfunction mapForYear(year: number) {\n  let m = cache.get(year)\n  if (!m) {\n    m = new Map()\n    // El feriado observado de Ano Nuevo puede caer el 31 de diciembre del ano anterior\n    for (const y of [year - 1, year, year + 1]) {\n      for (const h of holidaysOfYear(y)) if (h.date.startsWith(String(year))) m.set(h.date, h.name)\n    }\n    cache.set(year, m)\n  }\n  return m\n}\n\n// dateStr: \"YYYY-MM-DD\" (fecha de California). Devuelve el nombre del feriado o null.\nexport function holidayName(dateStr: string): string | null {\n  const year = parseInt(dateStr.slice(0, 4))\n  if (!year) return null\n  return mapForYear(year).get(dateStr) || null\n}\n",
  "src/lib/fumigation.ts": "// Precio que se le debe al subcontratista por una fumigacion.\n// Se mide en miles de pies cubicos (M), redondeado hacia arriba.\n// Hasta 25 M se cobra el minimo de $900 (25 M x $36). Arriba de 25 M, todo a $35 por M.\nexport const FUMIGATION_MIN_M = 25\nexport const FUMIGATION_MIN_CHARGE = 900\nexport const FUMIGATION_RATE_OVER_MIN = 35\n\nexport function fumigationCost(cubicFeet: number) {\n  const m = Math.max(1, Math.ceil(cubicFeet / 1000))\n  if (m <= FUMIGATION_MIN_M) {\n    return {\n      m,\n      amount: FUMIGATION_MIN_CHARGE,\n      label: m < FUMIGATION_MIN_M ? m + \" M, minimum charge\" : m + \" M x $36\",\n    }\n  }\n  return { m, amount: m * FUMIGATION_RATE_OVER_MIN, label: m + \" M x $\" + FUMIGATION_RATE_OVER_MIN }\n}\n\n// Horario fijo de fumigacion. Siempre termina a las 12:00 PM (se restablecen gas y servicios).\n// Lunes a jueves: 9:30 AM, 2.5 horas. Viernes y sabado: 8:30 AM, 3.5 horas. Domingo no se trabaja.\nexport function fumigationSlot(dateStr: string): { time: string; duration: string } | null {\n  if (!dateStr) return null\n  const dow = new Date(dateStr + \"T12:00:00Z\").getUTCDay()\n  if (dow >= 1 && dow <= 4) return { time: \"09:30\", duration: \"150\" }\n  if (dow === 5 || dow === 6) return { time: \"08:30\", duration: \"210\" }\n  return null\n}\n",
}

function load(file) {
  const raw = fs.readFileSync(file)
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  const text = raw.toString("utf8").replace(/^﻿/, "")
  if (text.includes("�")) return { bad: true }
  const eol = text.includes("\r\n") ? "\r\n" : "\n"
  return { raw, hasBom, eol, text: text.replace(/\r\n/g, "\n") }
}

function edit(rel, marker, ops) {
  const file = path.join(ROOT, ...rel.split("/"))
  if (!fs.existsSync(file)) { warn.push("No encuentro " + rel); return }
  const st = load(file)
  if (st.bad) { warn.push(rel + " no es UTF-8 limpio. Abrelo en VS Code y guardalo como UTF-8."); return }
  if (st.text.includes(marker)) { log.push("= " + rel + ": ya estaba"); return }
  let t = st.text
  for (const op of ops) {
    let idx = -1, len = 0, n = 0
    if (typeof op.find === "string") {
      n = t.split(op.find).length - 1
      idx = t.indexOf(op.find); len = op.find.length
    } else {
      const re = new RegExp(op.find.source, op.find.flags.replace("g", "") + "g")
      const ms = [...t.matchAll(re)]
      n = ms.length
      if (n) { idx = ms[0].index; len = ms[0][0].length }
    }
    if (n !== 1) { warn.push(rel + ": busque '" + String(op.find).slice(0, 70) + "' y encontre " + n + " veces (esperaba 1)."); return }
    if (op.mode === "after") t = t.slice(0, idx + len) + op.text + t.slice(idx + len)
    else if (op.mode === "before") t = t.slice(0, idx) + op.text + t.slice(idx)
    else t = t.slice(0, idx) + op.text + t.slice(idx + len)
  }
  pending.push({ file, label: rel, text: t, raw: st.raw, hasBom: st.hasBom, eol: st.eol, isNew: false })
  log.push("+ " + rel)
}

function addNew(rel, content) {
  const file = path.join(ROOT, ...rel.split("/"))
  if (fs.existsSync(file)) {
    const cur = load(file)
    if (!cur.bad && cur.text === content) { log.push("= " + rel + ": ya estaba"); return }
    pending.push({ file, label: rel, text: content, raw: fs.readFileSync(file), hasBom: false, eol: "\n", isNew: false })
    log.push("~ " + rel + " (reemplazado, hay respaldo)")
    return
  }
  pending.push({ file, label: rel, text: content, raw: null, hasBom: false, eol: "\n", isNew: true })
  log.push("+ " + rel + " (nuevo)")
}

for (const [rel, content] of Object.entries(NEW_FILES)) addNew(rel, content)

const TENT_OR = '(selectedServices.includes("tenting_preparing_details") || selectedServices.includes("fumigation"))'

const FUM_INFO = (dateVar, applyCall) => [
  '        {selectedServices.includes("fumigation") && (',
  '          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-600 space-y-2">',
  '            <p><span className="font-semibold text-slate-700">Fumigation schedule:</span> Mon-Thu 9:30 AM (2.5 h) - Fri-Sat 8:30 AM (3.5 h). Always finished by 12:00 PM so gas and utilities can be restored.</p>',
  '            {' + dateVar + ' && new Date(' + dateVar + ' + "T12:00:00Z").getUTCDay() === 0 && (',
  '              <p className="text-red-600 font-semibold">Sunday is not a work day. Pick another date.</p>',
  '            )}',
  '            <button type="button" onClick={() => ' + applyCall + '}',
  '              className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-semibold">',
  '              Apply fumigation time',
  '            </button>',
  '          </div>',
  '        )}',
  '',
  '',
].join("\n")

// ---------------------------------------------------------------- 1) Notas del tecnico visibles para admin
edit("src/app/(dashboard)/jobs/[id]/page.tsx", "technician_notes", [
  { find: '.select("tent_size_cuft,', mode: "replace", text: '.select("technician_notes,tent_size_cuft,' },
])

// ---------------------------------------------------------------- Detalle del trabajo
edit("src/app/(dashboard)/jobs/[id]/JobDetailClient.tsx", "fumigationSlot", [
  { find: 'import { DeleteJobButton } from "./DeleteJobButton"', mode: "after",
    text: '\nimport { fumigationSlot, fumigationCost } from "@/lib/fumigation"' },
  { find: '<option value="120">2 hours</option>', mode: "after", text: '\n              <option value="150">2.5 hours</option>' },
  { find: '<option value="180">3 hours</option>', mode: "after", text: '\n              <option value="210">3.5 hours</option>' },
  { find: "  async function handleSave() {", mode: "before",
    text: [
      '  function applyFumigationSlot(dateStr: string) {',
      '    const slot = fumigationSlot(dateStr)',
      '    if (!slot) return',
      '    setSchedTime(slot.time)',
      '    setDuration(slot.duration)',
      '  }',
      '',
      '',
    ].join("\n") },
  { find: '<input type="date" value={schedDate} onChange={e => setSchedDate(e.target.value)} className={inputClass} />', mode: "replace",
    text: '<input type="date" value={schedDate} onChange={e => { setSchedDate(e.target.value); if (selectedServices.includes("fumigation")) applyFumigationSlot(e.target.value) }} className={inputClass} />' },
  { find: 'tent_size_cuft: selectedServices.includes("tenting_preparing_details") && tentSize', mode: "replace",
    text: 'tent_size_cuft: ' + TENT_OR + ' && tentSize' },
  { find: '{selectedServices.includes("tenting_preparing_details") && (', mode: "replace",
    text: '{' + TENT_OR + ' && (' },
  { find: '{status === "on_hold" && (', mode: "before", text: FUM_INFO("schedDate", "applyFumigationSlot(schedDate)").trimStart() },
  { find: '<p className="text-xs text-slate-500 mt-1">Shows up in Sub Payables once the job is completed.</p>', mode: "after",
    text: [
      '',
      '            {selectedServices.includes("fumigation") && Number(tentSize) > 0 && (() => {',
      '              const c = fumigationCost(Number(tentSize))',
      '              return (',
      '                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">',
      '                  <span>Fumigation rate: <b>${c.amount.toLocaleString("en-US")}</b> ({c.label})</span>',
      '                  <button type="button" onClick={() => setSubAmount(String(c.amount))}',
      '                    className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold">Use this amount</button>',
      '                </div>',
      '              )',
      '            })()}',
    ].join("\n") },
  { find: /^[ \t]*<div>\n[ \t]*<label className=\{labelClass\}>Office Notes<\/label>/m, mode: "before",
    text: [
      '        {job.technician_notes && (',
      '          <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">',
      '            <label className={labelClass}>Technician Notes</label>',
      '            <p className="text-sm text-slate-700 whitespace-pre-wrap">{job.technician_notes}</p>',
      '          </div>',
      '        )}',
      '',
      '',
    ].join("\n") },
])

// ---------------------------------------------------------------- Nuevo trabajo
edit("src/app/(dashboard)/jobs/new/NewJobClient.tsx", "fumigationSlot", [
  { find: 'import { useRouter } from "next/navigation"', mode: "after",
    text: '\nimport { fumigationSlot } from "@/lib/fumigation"' },
  { find: '<option value="120">2 hours</option>', mode: "after", text: '\n                <option value="150">2.5 hours</option>' },
  { find: '<option value="180">3 hours</option>', mode: "after", text: '\n                <option value="210">3.5 hours</option>' },
  { find: '  const showSubtype = selectedServices.includes("real_estate")', mode: "before",
    text: [
      '  function applyFumigationSlot(dateStr: string) {',
      '    const slot = fumigationSlot(dateStr)',
      '    if (!slot) return',
      '    setForm(prev => ({ ...prev, scheduled_time: slot.time, duration: slot.duration }))',
      '  }',
      '',
      '',
    ].join("\n") },
  { find: '<input type="date" value={form.scheduled_date} onChange={e => set("scheduled_date", e.target.value)} className={inputClass} />', mode: "replace",
    text: '<input type="date" value={form.scheduled_date} onChange={e => { set("scheduled_date", e.target.value); if (selectedServices.includes("fumigation")) applyFumigationSlot(e.target.value) }} className={inputClass} />' },
  { find: '{selectedServices.includes("tenting_preparing_details") && (', mode: "replace",
    text: '{' + TENT_OR + ' && (' },
  { find: "{/* Real Estate subtype */}", mode: "before", text: FUM_INFO("form.scheduled_date", "applyFumigationSlot(form.scheduled_date)").trimStart() },
])

edit("src/app/api/jobs/route.ts", '|| finalServiceTypes.includes("fumigation")', [
  { find: 'finalServiceTypes.includes("tenting_preparing_details") && Number(body.tent_size_cuft) > 0', mode: "replace",
    text: '(finalServiceTypes.includes("tenting_preparing_details") || finalServiceTypes.includes("fumigation")) && Number(body.tent_size_cuft) > 0' },
])

// ---------------------------------------------------------------- 2) Feriados en el calendario
edit("src/app/(dashboard)/schedule/page.tsx", "holidayName", [
  { find: 'import { serviceLabels, serviceColors, serviceEmojis } from "@/lib/service-config"', mode: "after",
    text: '\nimport { holidayName } from "@/lib/us-holidays"' },
  { find: "{dayJobsAllDay.length > 0 && (", mode: "before",
    text: '{holidayName(targetPacific) && (\n              <div className="px-2 py-1 bg-red-50 border-b border-red-100 text-xs font-semibold text-red-700 truncate" title={holidayName(targetPacific) || ""}>\n                US Holiday: {holidayName(targetPacific)}\n              </div>\n            )}\n\n            ' },
  { find: "{allDayJobs.length > 0 && (", mode: "before",
    text: '{holidayName(dayStr) && (\n                      <div className="px-1 py-0.5 bg-red-50 border-b border-red-100 text-[10px] leading-tight font-semibold text-red-700 truncate" title={holidayName(dayStr) || ""}>\n                        {holidayName(dayStr)}\n                      </div>\n                    )}\n\n                    ' },
])

// ---------------------------------------------------------------- 3) Tecnicos: buscar cliente por ciudad
edit("src/app/(dashboard)/my-jobs/page.tsx", "cityIds", [
  { find: "const { data: customers } = await supabase", mode: "before",
    text: [
      'const safe = q.replace(/[,()%*]/g, " ").trim() || "~"',
      '      const { data: cityProps } = await supabase',
      '        .from("customer_properties")',
      '        .select("customer_id")',
      '        .in("customer_id", customerIds)',
      '        .ilike("city", `%${safe}%`)',
      '      const cityIds = [...new Set((cityProps || []).map((p: any) => p.customer_id))]',
      '      const orParts = [`name.ilike.%${safe}%`, `phone_primary.ilike.%${safe}%`]',
      '      if (cityIds.length > 0) orParts.push(`id.in.(${cityIds.join(",")})`)',
      '      ',
    ].join("\n") },
  { find: ".or(`name.ilike.%${q}%,phone_primary.ilike.%${q}%`)", mode: "replace", text: '.or(orParts.join(","))' },
])
edit("src/app/(dashboard)/my-jobs/MyJobsClient.tsx", "or city", [
  { find: 'placeholder="Search your customers..."', mode: "replace", text: 'placeholder="Search your customers by name, phone or city..."' },
  { find: '<p className="text-xs text-slate-400 truncate">{c.phone_primary}</p>', mode: "replace",
    text: '<p className="text-xs text-slate-400 truncate">{c.phone_primary}{c.customer_properties?.[0]?.city ? " - " + c.customer_properties[0].city : ""}</p>' },
])

if (warn.length) {
  console.log("NO SE CAMBIO NADA. Avisos:\n" + warn.map((w) => " ! " + w).join("\n") + "\n\nMandame este texto completo.")
  process.exit(2)
}
for (const p of pending) {
  if (p.isNew) fs.mkdirSync(path.dirname(p.file), { recursive: true })
  else fs.writeFileSync(path.join(os.tmpdir(), p.label.replace(/[^a-z0-9]+/gi, "_") + "." + stamp + ".bak"), p.raw)
  fs.writeFileSync(p.file, (p.hasBom ? "﻿" : "") + p.text.replace(/\n/g, p.eol), "utf8")
}
console.log(log.join("\n") + "\n\nListo (" + pending.length + " archivos). Ahora: npm run build")
