// patch-services-crew-quote.mjs
// 1) Renombra la etiqueta del servicio crew_work: "Crew Work" -> "Crew Work Real Estate" (la clave no cambia, los 46 trabajos existentes siguen igual)
// 2) Agrega el servicio nuevo quote_over_the_phone: "Quote Over the Phone"
// Todo o nada, idempotente, conserva BOM y CRLF, respaldos en la carpeta temporal.
// Uso (desde la raiz del proyecto): node scripts/patch-services-crew-quote.mjs
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const MARK = "PATCH:services-crew-quote-v1";
const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();

const NEW_KEY = "quote_over_the_phone";
const NEW_LABEL = "Quote Over the Phone";
const NEW_COLOR = "#0EA5E9";
const NEW_BG = "bg-sky-100 border-sky-400 text-sky-800";
const NEW_EMOJI = "☎️"; // telefono
const CREW_LABEL = "Crew Work Real Estate";

// Cada edicion: [ancla (debe aparecer exactamente 1 vez), reemplazo]
const FILES = [
  {
    file: "src/lib/service-config.ts",
    edits: [
      ['crew_work:           "Crew Work",', `crew_work:           "${CREW_LABEL}",`],
      ["export const serviceLabels: Record<string,string> = {",
       `export const serviceLabels: Record<string,string> = { // ${MARK}\n  ${NEW_KEY}: "${NEW_LABEL}",`],
      ["export const serviceEmojis: Record<string,string> = {",
       `export const serviceEmojis: Record<string,string> = {\n  ${NEW_KEY}: "${NEW_EMOJI}",`],
      ["export const serviceColors: Record<string,string> = {",
       `export const serviceColors: Record<string,string> = {\n  ${NEW_KEY}: "${NEW_COLOR}",`],
      ["export const serviceColorsBg: Record<string,string> = {",
       `export const serviceColorsBg: Record<string,string> = {\n  ${NEW_KEY}: "${NEW_BG}",`],
    ],
  },
  {
    file: "src/app/(dashboard)/jobs/new/NewJobClient.tsx",
    edits: [
      ['{ value: "crew_work",           label: "Crew Work",', `{ value: "crew_work",           label: "${CREW_LABEL}",`],
      ['{ value: "tenting_preparing_details", label: "Tenting Preparing Details", color: "#C026D3" },',
       `{ value: "tenting_preparing_details", label: "Tenting Preparing Details", color: "#C026D3" },\n  { value: "${NEW_KEY}", label: "${NEW_LABEL}", color: "${NEW_COLOR}" }, // ${MARK}`],
    ],
  },
  {
    file: "src/app/(dashboard)/jobs/[id]/JobDetailClient.tsx",
    edits: [
      ['{ value: "crew_work",           label: "Crew Work",', `{ value: "crew_work",           label: "${CREW_LABEL}",`],
      ['{ value: "tenting_preparing_details", label: "Tenting Preparing Details", color: "#C026D3" },',
       `{ value: "tenting_preparing_details", label: "Tenting Preparing Details", color: "#C026D3" },\n  { value: "${NEW_KEY}", label: "${NEW_LABEL}", color: "${NEW_COLOR}" }, // ${MARK}`],
    ],
  },
  {
    file: "src/app/(dashboard)/customers/[id]/page.tsx",
    edits: [
      ['crew_work: "Crew Work",', `crew_work: "${CREW_LABEL}", ${NEW_KEY}: "${NEW_LABEL}", /* ${MARK} */`],
    ],
  },
  {
    file: "src/app/(dashboard)/my-jobs/MyJobsClient.tsx",
    edits: [
      ['crew_work: "Crew Work",', `crew_work: "${CREW_LABEL}", ${NEW_KEY}: "${NEW_LABEL}", /* ${MARK} */`],
    ],
  },
  {
    file: "src/app/api/reports/pdf/route.ts",
    edits: [
      ['crew_work: "Crew Work",', `crew_work: "${CREW_LABEL}", ${NEW_KEY}: "${NEW_LABEL}", /* ${MARK} */`],
    ],
  },
  {
    file: "src/app/(dashboard)/jobs/page.tsx",
    edits: [
      ['bedbug_inspection: "Bedbug Inspection",\n}',
       `bedbug_inspection: "Bedbug Inspection",\n  crew_work: "${CREW_LABEL}", ${NEW_KEY}: "${NEW_LABEL}", /* ${MARK} */\n}`],
    ],
  },
];

function count(hay, needle) {
  let n = 0, i = 0;
  while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
  return n;
}

const errors = [];
const plans = [];

for (const f of FILES) {
  const abs = path.join(ROOT, f.file);
  if (!fs.existsSync(abs)) { errors.push(`No existe: ${f.file}`); continue; }
  const raw = fs.readFileSync(abs, "utf8");
  const hasBom = raw.charCodeAt(0) === 0xfeff;
  const body = hasBom ? raw.slice(1) : raw;
  const crlf = body.includes("\r\n");
  let text = body.replace(/\r\n/g, "\n");
  if (text.includes(MARK)) { plans.push({ f, skip: true }); continue; }
  for (const [anchor, repl] of f.edits) {
    const n = count(text, anchor);
    if (n !== 1) { errors.push(`${f.file}: ancla encontrada ${n} veces (se esperaba 1): ${anchor.split("\n")[0]}`); continue; }
    text = text.replace(anchor, () => repl);
  }
  if (!text.includes(MARK)) errors.push(`${f.file}: no quedo el marcador`);
  let out = crlf ? text.replace(/\n/g, "\r\n") : text;
  if (hasBom) out = "﻿" + out;
  plans.push({ f, abs, raw, out });
}

if (errors.length) {
  console.error("NO se cambio ningun archivo:");
  for (const e of errors) console.error("  - " + e);
  process.exit(2);
}

const todo = plans.filter(p => !p.skip);
if (!todo.length) {
  console.log("Ya estaba aplicado (" + MARK + "). Nada que hacer.");
  process.exit(0);
}

const bkDir = path.join(os.tmpdir(), "impressive-backup-services-crew-quote-" + Date.now());
fs.mkdirSync(bkDir, { recursive: true });
for (const p of todo) {
  const bk = path.join(bkDir, p.f.file.replace(/[\\/\[\]()]/g, "_"));
  fs.writeFileSync(bk, p.raw, "utf8");
}
const written = [];
try {
  for (const p of todo) { fs.writeFileSync(p.abs, p.out, "utf8"); written.push(p); }
} catch (e) {
  for (const p of written) fs.writeFileSync(p.abs, p.raw, "utf8");
  console.error("Error al escribir, se restauraron los archivos: " + e.message);
  process.exit(2);
}
for (const p of plans) console.log((p.skip ? "  ya estaba: " : "  OK: ") + p.f.file);
console.log("Respaldos en: " + bkDir);
console.log("Listo: Crew Work -> " + CREW_LABEL + " y nuevo servicio " + NEW_LABEL + ".");
