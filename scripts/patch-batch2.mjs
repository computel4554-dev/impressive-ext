#!/usr/bin/env node
// Lote 2 (14 nov): boton Delete a la izquierda (con confirmacion), videos de 180 s, Snap/Blue Traps como materiales con cantidad, busqueda por ciudad (clientes).
// Uso (desde la raiz del proyecto):  node scripts/patch-batch2.mjs
// Todo o nada: si un archivo no coincide, no se cambia NADA. Se puede correr varias veces.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const stamp = Date.now()
const warn = []
const log = []
const pending = []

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

const D = "src/app/(dashboard)/"

// ---------------------------------------------------------------- 1) Boton Delete a la izquierda + confirmacion
edit(D + "jobs/[id]/PhotosSection.tsx", "window.confirm", [
  { find: "async function handleDelete(photo: any) {", mode: "after", text: '\n    if (!window.confirm("Delete this file? This cannot be undone.")) return' },
  { find: "absolute top-1 right-1 w-7 h-7", mode: "replace", text: "absolute top-1 left-1 w-7 h-7" },
])
edit(D + "my-jobs/PhotoUpload.tsx", "window.confirm", [
  { find: "async function handleDelete(photo: any) {", mode: "after", text: '\n    if (!window.confirm("Delete this file? This cannot be undone.")) return' },
  { find: "absolute top-1 right-1 w-7 h-7", mode: "replace", text: "absolute top-1 left-1 w-7 h-7" },
  { find: "const duration = await getVideoDuration(file)", mode: "before",
    text: 'if (file.size > 50 * 1024 * 1024) {\n        throw new Error("Video is too large (" + Math.round(file.size / 1048576) + " MB). Max 50 MB. Record at 720p or a shorter clip.")\n      }\n      ' },
  { find: "if (duration > 30) {", mode: "replace", text: "if (duration > 180) {" },
  { find: "Videos must be 30 seconds or shorter. Please record a shorter clip.", mode: "replace", text: "Videos must be 3 minutes (180 seconds) or shorter. Please record a shorter clip." },
  { find: "60000", mode: "replace", text: "180000" },
])

// ---------------------------------------------------------------- 2) Videos de hasta 180 segundos (limite del bucket: 50 MB)
edit(D + "jobs/[id]/AdminPhotoUpload.tsx", "MAX_VIDEO_MB", [
  { find: "const MAX_VIDEO_SECONDS = 30", mode: "replace", text: "const MAX_VIDEO_SECONDS = 180\nconst MAX_VIDEO_MB = 50" },
  { find: 'if (file.type.startsWith("video/")) {', mode: "after",
    text: '\n      if (file.size > MAX_VIDEO_MB * 1024 * 1024) {\n        throw new Error("Video is too large (" + Math.round(file.size / 1048576) + " MB). Max " + MAX_VIDEO_MB + " MB. Record at 720p or a shorter clip.")\n      }' },
  { find: "Videos are limited to {MAX_VIDEO_SECONDS} seconds.", mode: "replace", text: "Videos are limited to {MAX_VIDEO_SECONDS} seconds and {MAX_VIDEO_MB} MB." },
  { find: "60000", mode: "replace", text: "180000" },
])

// ---------------------------------------------------------------- 3) Snap Traps y Blue Traps: material con cantidad (ya no servicio)
edit(D + "jobs/[id]/MaterialsSection.tsx", "Blue Traps", [
  { find: '  "Advion Gel",\n]', mode: "replace", text: '  "Advion Gel",\n  "Snap Traps",\n  "Blue Traps",\n]' },
  { find: 'placeholder="Amount (oz/ml)"', mode: "replace", text: 'placeholder={/traps/i.test(m.chemical) ? "Qty" : "Amount (oz/ml)"}' },
])
edit(D + "jobs/new/NewJobClient.tsx", "snap-traps-removed", [
  { find: /^[ \t]*\{ value: "snap_traps"[^\n]*\n/m, mode: "replace", text: "  // snap-traps-removed: ahora es material (Materials Used)\n" },
])
edit(D + "jobs/[id]/JobDetailClient.tsx", 'v.value !== "snap_traps"', [
  { find: "{serviceTypes.map(s => {", mode: "replace",
    text: '{serviceTypes.filter(v => v.value !== "snap_traps" || selectedServices.includes("snap_traps")).map(s => {' },
])

// ---------------------------------------------------------------- 4) Clientes: buscar tambien por ciudad
edit(D + "customers/page.tsx", "city.ilike", [
  { find: '.ilike("address", `%${q}%`)', mode: "replace",
    text: '.or(`address.ilike.%${q.replace(/[,()]/g, " ")}%,city.ilike.%${q.replace(/[,()]/g, " ")}%`)' },
  { find: "// Search by address", mode: "replace", text: "// Search by address or city" },
  { find: 'placeholder="Search by name, phone, email or address..."', mode: "replace", text: 'placeholder="Search by name, phone, email, address or city..."' },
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
