#!/usr/bin/env node
// Arregla el monto a cobrar (Amount to Collect) y mejora la pestana Reports.
// Uso (desde la raiz del proyecto):  node scripts/patch-amounts-reports.mjs
// Se puede correr varias veces. Guarda copias de respaldo en la carpeta temporal.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const FILES = {
  page: path.join(ROOT, "src", "app", "(dashboard)", "jobs", "[id]", "page.tsx"),
  route: path.join(ROOT, "src", "app", "api", "jobs", "[id]", "route.ts"),
  report: path.join(ROOT, "src", "app", "(dashboard)", "reports", "page.tsx"),
}
const log = []
const warn = []
const stamp = Date.now()

function load(file, label) {
  if (!fs.existsSync(file)) { warn.push("No encuentro " + label + " (" + file + ")"); return null }
  const raw = fs.readFileSync(file)
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  let text = raw.toString("utf8").replace(/^\uFEFF/, "")
  if (text.includes("\uFFFD")) { warn.push(label + " no es UTF-8 limpio. Abrelo en VS Code y guardalo como UTF-8."); return null }
  const eol = text.includes("\r\n") ? "\r\n" : "\n"
  return { file, label, raw, hasBom, eol, text: text.replace(/\r\n/g, "\n"), original: text.replace(/\r\n/g, "\n") }
}
function save(st) {
  if (st.text === st.original) return
  const backup = path.join(os.tmpdir(), st.label.replace(/[^a-z0-9]+/gi, "_") + "." + stamp + ".bak")
  fs.writeFileSync(backup, st.raw)
  fs.writeFileSync(st.file, (st.hasBom ? "\uFEFF" : "") + st.text.replace(/\n/g, st.eol), "utf8")
  log.push("  (respaldo de " + st.label + ": " + backup + ")")
}
function count(text, needle) { return needle ? text.split(needle).length - 1 : 0 }

// Aplica un grupo de reemplazos: todo o nada.
function applyGroup(st, name, marker, steps) {
  if (st.text.includes(marker)) { log.push("= " + name + ": ya estaba"); return true }
  let t = st.text
  for (const s of steps) {
    const n = count(t, s.find)
    if (n !== 1) {
      warn.push(name + ": no pude aplicar '" + s.what + "' (encontre " + n + " coincidencias, esperaba 1). No se cambio nada de este grupo.")
      return false
    }
    t = t.replace(s.find, () => s.replace)
  }
  st.text = t
  log.push("+ " + name)
  return true
}

// ---------- 1) jobs/[id]/page.tsx : pedir amount_to_collect ----------
let pageOk = false
{
  const st = load(FILES.page, "jobs/[id]/page.tsx")
  if (st) {
    const re = /(\.from\("jobs"\)\s*\.select\()(["'`])([^"'`]*)\2/
    const m = re.exec(st.text)
    if (!m) warn.push("jobs/[id]/page.tsx: no encontre el .from(\"jobs\").select(\"...\").")
    else if (m[3].includes("amount_to_collect")) { pageOk = true; log.push("= page.tsx: ya pide amount_to_collect") }
    else if (m[3].trim().startsWith("*")) { pageOk = true; log.push("= page.tsx: el select usa *, ya incluye el monto") }
    else {
      const q = m[2]
      st.text = st.text.replace(re, () => m[1] + q + "amount_to_collect,amount_collected," + m[3] + q)
      if (/\.select\(["'`]amount_to_collect,amount_collected,/.test(st.text)) {
        pageOk = true
        save(st)
        log.push("+ page.tsx: ahora carga amount_to_collect y amount_collected")
      } else warn.push("jobs/[id]/page.tsx: no pude verificar el cambio.")
    }
  }
}

// ---------- 2) api/jobs/[id]/route.ts : guardar amount_to_collect ----------
if (!pageOk) {
  warn.push("No se toco api/jobs/[id]/route.ts porque la pagina no pudo cargar el monto (guardar asi borraria los montos).")
} else {
  const st = load(FILES.route, "api/jobs/[id]/route.ts")
  if (st) {
    if (st.text.includes('"amount_to_collect" in body')) log.push("= route.ts: ya guardaba amount_to_collect")
    else {
      const re = /^([ \t]*)if \(body\.service_types\?\.length > 0\) updateData\.service_types = body\.service_types[ \t]*$/m
      const m = re.exec(st.text)
      if (!m) warn.push("route.ts: no encontre la linea 'if (body.service_types?.length > 0) updateData.service_types = ...'.")
      else {
        const i = m[1]
        const block = [
          i + 'if ("amount_to_collect" in body && (auth as any).profile?.role !== "technician") {',
          i + "  const raw = body.amount_to_collect",
          i + '  const amt = raw === null || raw === undefined || raw === "" ? null : Number(raw)',
          i + "  if (amt !== null && (!Number.isFinite(amt) || amt < 0)) {",
          i + '    return NextResponse.json({ error: "Invalid amount" }, { status: 400 })',
          i + "  }",
          i + "  updateData.amount_to_collect = amt",
          i + "}",
        ].join("\n")
        st.text = st.text.slice(0, m.index + m[0].length) + "\n" + block + st.text.slice(m.index + m[0].length)
        save(st)
        log.push("+ route.ts: PATCH guarda amount_to_collect (solo owner y dispatcher)")
      }
    }
  }
}

// ---------- 3) reports/page.tsx ----------
{
  const st = load(FILES.report, "reports/page.tsx")
  if (st) {
    // 3a) fechas en hora de California
    applyGroup(st, "Reports: mes/ano y rango en hora de California", "laToDate(selectedYear", [
      {
        what: "import",
        find: 'import Link from "next/link"',
        replace: 'import Link from "next/link"\nimport { laParts, laToDate } from "@/lib/la-time"',
      },
      {
        what: "mes por defecto",
        find: "const selectedMonth = searchParams.month ? parseInt(searchParams.month) : now.getMonth() + 1",
        replace: "const selectedMonth = searchParams.month ? parseInt(searchParams.month) : laParts(now).month + 1",
      },
      {
        what: "ano por defecto",
        find: "const selectedYear = searchParams.year ? parseInt(searchParams.year) : now.getFullYear()",
        replace: "const selectedYear = searchParams.year ? parseInt(searchParams.year) : laParts(now).year",
      },
      {
        what: "startDate/endDate",
        find:
          "  const startDate = new Date(selectedYear, selectedMonth - 1, 1)\n" +
          "  const endDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59)",
        replace:
          "  const nextYear = selectedMonth === 12 ? selectedYear + 1 : selectedYear\n" +
          "  const nextMonth = selectedMonth === 12 ? 0 : selectedMonth\n" +
          "  const startDate = laToDate(selectedYear, selectedMonth - 1, 1, 0, 0)\n" +
          "  const endDate = new Date(laToDate(nextYear, nextMonth, 1, 0, 0).getTime() - 1)",
      },
      {
        what: "lista de anos",
        find: "const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]",
        replace: "const currentYear = laParts(now).year\n  const years = [currentYear - 1, currentYear, currentYear + 1]",
      },
    ])

    // 3b) montos: por cobrar vs programado
    applyGroup(st, "Reports: Por cobrar vs Programado y etiquetas de monto", "amountState(", [
      {
        what: "funciones auxiliares",
        find: "export default async function ReportsPage({",
        replace:
          'const NOT_BILLABLE = ["cancelled", "customer_no_show", "rescheduled"]\n\n' +
          'const money = (n: number) =>\n  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })\n\n' +
          "function amountState(job: any) {\n" +
          '  if (job.amount_collected) return { label: "Marked collected", color: "text-green-600" }\n' +
          '  if (job.status === "completed") return { label: "To collect", color: "text-amber-600" }\n' +
          '  if (NOT_BILLABLE.includes(job.status)) return { label: "Not billable", color: "text-slate-400" }\n' +
          '  return { label: "Scheduled", color: "text-slate-500" }\n' +
          "}\n\n" +
          "export default async function ReportsPage({",
      },
      {
        what: "calculo de totales",
        find:
          "  const totalPending = jobList\n" +
          "    .filter((j: any) => !j.amount_collected && j.amount_to_collect)\n" +
          "    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)",
        replace:
          "  const toCollect = jobList\n" +
          '    .filter((j: any) => j.status === "completed" && !j.amount_collected && j.amount_to_collect)\n' +
          "    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)\n" +
          "  const upcoming = jobList\n" +
          '    .filter((j: any) => j.status !== "completed" && !NOT_BILLABLE.includes(j.status) && !j.amount_collected && j.amount_to_collect)\n' +
          "    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)",
      },
      {
        what: "rejilla de tarjetas",
        find: '<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">',
        replace: '<div className="grid grid-cols-2 lg:grid-cols-5 gap-4">',
      },
      {
        what: "tarjeta Collected",
        find:
          '          <p className="text-3xl font-bold text-blue-600">${totalCollected.toFixed(2)}</p>\n' +
          '          <p className="text-xs text-slate-400 mt-1">Collected</p>',
        replace:
          '          <p className="text-2xl font-bold text-blue-600">{money(totalCollected)}</p>\n' +
          '          <p className="text-xs text-slate-400 mt-1">Marked Collected</p>',
      },
      {
        what: "tarjeta Pending Payment",
        find:
          '          <p className="text-3xl font-bold text-amber-600">${totalPending.toFixed(2)}</p>\n' +
          '          <p className="text-xs text-slate-400 mt-1">Pending Payment</p>\n' +
          "        </div>",
        replace:
          '          <p className="text-2xl font-bold text-amber-600">{money(toCollect)}</p>\n' +
          '          <p className="text-xs text-slate-400 mt-1">To Collect (completed jobs)</p>\n' +
          "        </div>\n" +
          '        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">\n' +
          '          <p className="text-2xl font-bold text-slate-500">{money(upcoming)}</p>\n' +
          '          <p className="text-xs text-slate-400 mt-1">Scheduled (not done yet)</p>\n' +
          "        </div>",
      },
      {
        what: "color del monto en la tabla",
        find: '<p className={"text-sm font-bold " + (job.amount_collected ? "text-green-600" : "text-amber-600")}>',
        replace: '<p className={"text-sm font-bold " + amountState(job).color}>',
      },
      {
        what: "etiqueta del monto en la tabla",
        find: '{job.amount_collected ? "Collected" : "Pending"}',
        replace: "{amountState(job).label}",
      },
    ])
    save(st)
  }
}

console.log(log.join("\n"))
if (warn.length) console.log("\nAVISOS:\n" + warn.map((w) => " ! " + w).join("\n"))
console.log(warn.length ? "\nRevisa los avisos antes de hacer deploy." : "\nListo. Ahora: npm run build")
process.exit(warn.length ? 2 : 0)