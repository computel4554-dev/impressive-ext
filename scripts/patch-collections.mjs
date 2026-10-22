#!/usr/bin/env node
// Collections: seguimiento de cobros (menu, dashboard, pagos del tecnico, API, Reports).
// Uso (desde la raiz del proyecto):  node scripts/patch-collections.mjs
// Antes hay que haber creado src/app/(dashboard)/collections/page.tsx y CollectionsClient.tsx
// y corrido el SQL de las columnas nuevas. Se puede correr varias veces.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const D = (...p) => path.join(ROOT, "src", ...p)
const FILES = {
  sidebar: D("components", "layout", "Sidebar.tsx"),
  dash: D("app", "(dashboard)", "dashboard", "page.tsx"),
  route: D("app", "api", "jobs", "[id]", "route.ts"),
  myjobs: D("app", "(dashboard)", "my-jobs", "MyJobsClient.tsx"),
  jobpage: D("app", "(dashboard)", "jobs", "[id]", "page.tsx"),
  jobclient: D("app", "(dashboard)", "jobs", "[id]", "JobDetailClient.tsx"),
  reports: D("app", "(dashboard)", "reports", "page.tsx"),
  colPage: D("app", "(dashboard)", "collections", "page.tsx"),
  colClient: D("app", "(dashboard)", "collections", "CollectionsClient.tsx"),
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

// Ejecuta una funcion de edicion sobre un archivo. fn(text, errs) devuelve el texto nuevo o null.
function edit(key, label, marker, okMsg, fn) {
  const st = load(FILES[key], label)
  if (!st) return false
  if (marker && st.text.includes(marker)) { log.push("= " + label + ": ya estaba"); return true }
  const errs = []
  const out = fn(st.text, errs)
  if (errs.length || out == null) {
    warn.push(label + ": no pude aplicar: " + (errs.join("; ") || "error desconocido") + ". No se cambio nada en este archivo.")
    return false
  }
  st.text = out
  save(st)
  log.push("+ " + label + ": " + okMsg)
  return true
}
function need(t, find, what, errs) {
  const n = count(t, find)
  if (n !== 1) { errs.push("'" + what + "' (encontre " + n + " coincidencias, esperaba 1)"); return false }
  return true
}

// ---------- 0) archivos nuevos de Collections ----------
for (const k of ["colPage", "colClient"]) {
  if (!fs.existsSync(FILES[k])) warn.push("Falta " + FILES[k] + ". Crea primero los dos archivos de Collections (paso 1).")
}

// ---------- 1) Sidebar: enlace Collections ----------
edit("sidebar", "Sidebar.tsx", '"/collections"', "enlace Collections en el menu", (t, errs) => {
  const imp = 'import { LayoutDashboard, Calendar, ClipboardList, Users, UserCog, Settings, Menu, X } from "lucide-react"'
  need(t, imp, "import de lucide-react", errs)
  const m = /^([ \t]*)\{ href: "\/reports"[^\n]*\},[ \t]*$/m.exec(t)
  if (!m) errs.push("la linea del enlace /reports")
  if (errs.length) return null
  t = t.replace(imp, () => imp.replace("Menu, X }", "Menu, X, DollarSign }"))
  const m2 = /^([ \t]*)\{ href: "\/reports"[^\n]*\},[ \t]*$/m.exec(t)
  const end = m2.index + m2[0].length
  return t.slice(0, end) + "\n" + m2[1] + '{ href: "/collections", label: "Collections", icon: DollarSign },' + t.slice(end)
})

// ---------- 2) Dashboard: tarjeta To Collect ----------
edit("dash", "dashboard/page.tsx", "View all →", "tarjeta To Collect", (t, errs) => {
  const impAnchor = 'import { redirect } from "next/navigation"'
  const doneAnchor = '  const completed = todayJobs.filter((j: any) => j.status === "completed").length'
  need(t, impAnchor, "import de redirect", errs)
  need(t, doneAnchor, "linea const completed", errs)
  const sIdx = t.indexOf("Today&apos;s Schedule</h2>")
  if (sIdx === -1) errs.push("el titulo Today's Schedule")
  if (errs.length) return null
  const cardStart = t.lastIndexOf('<div className="bg-white rounded-xl border border-slate-200 shadow-sm">', sIdx)
  if (cardStart === -1) { errs.push("el contenedor de Today's Schedule"); return null }
  const lineStart = t.lastIndexOf("\n", cardStart) + 1
  const query =
    "\n" +
    "  const { data: dueJobs } = await supabase\n" +
    '    .from("jobs")\n' +
    '    .select("id,job_number,scheduled_at,amount_to_collect,customers(name)")\n' +
    '    .eq("status", "completed")\n' +
    '    .or("amount_collected.is.null,amount_collected.eq.false")\n' +
    '    .gt("amount_to_collect", 0)\n' +
    '    .order("scheduled_at", { ascending: true })\n' +
    "    .limit(1000)\n" +
    "  const due = (dueJobs || []).map((j: any) => ({\n" +
    "    ...j,\n" +
    "    amount: Number(j.amount_to_collect) || 0,\n" +
    "    days: j.scheduled_at ? Math.max(0, Math.floor((Date.now() - new Date(j.scheduled_at).getTime()) / 86400000)) : 0,\n" +
    "  }))\n" +
    "  const dueTotal = due.reduce((s: number, j: any) => s + j.amount, 0)\n" +
    "  const dueOver30 = due.filter((j: any) => j.days > 30).reduce((s: number, j: any) => s + j.amount, 0)\n" +
    '  const dueMoney = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })'
  const card = [
    '      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">',
    '        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">',
    "          <div>",
    '            <h2 className="font-semibold text-slate-800">To Collect</h2>',
    '            <p className="text-xs text-slate-400 mt-0.5">Completed jobs without a confirmed payment</p>',
    "          </div>",
    '          <Link href="/collections" className="text-sm font-semibold text-blue-600 hover:underline">View all →</Link>',
    "        </div>",
    "        {due.length === 0 ? (",
    '          <div className="py-8 text-center text-sm text-slate-400">Nothing pending. All caught up.</div>',
    "        ) : (",
    "          <>",
    '            <div className="grid grid-cols-3 gap-4 px-5 py-4 border-b border-slate-100">',
    '              <div><p className="text-xs text-slate-400">Total</p><p className="text-xl font-bold text-amber-600">{dueMoney(dueTotal)}</p></div>',
    '              <div><p className="text-xs text-slate-400">Jobs</p><p className="text-xl font-bold text-slate-900">{due.length}</p></div>',
    '              <div><p className="text-xs text-slate-400">Over 30 days</p><p className="text-xl font-bold text-red-600">{dueMoney(dueOver30)}</p></div>',
    "            </div>",
    '            <div className="divide-y divide-slate-50">',
    "              {due.slice(0, 5).map((j: any) => (",
    '                <Link key={j.id} href="/collections" className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">',
    '                  <span className={"text-xs font-semibold px-2 py-0.5 rounded-full " + (j.days > 30 ? "bg-red-100 text-red-700" : j.days > 7 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600")}>{j.days}d</span>',
    '                  <div className="flex-1 min-w-0">',
    '                    <p className="text-sm font-semibold text-slate-800 truncate">{(j.customers as any)?.name || "—"}</p>',
    '                    <p className="text-xs text-slate-400">{j.job_number}</p>',
    "                  </div>",
    '                  <span className="text-sm font-bold text-slate-800">{dueMoney(j.amount)}</span>',
    "                </Link>",
    "              ))}",
    "            </div>",
    "          </>",
    "        )}",
    "      </div>",
    "",
    "",
  ].join("\n")
  t = t.slice(0, lineStart) + card + t.slice(lineStart)
  t = t.replace(doneAnchor, () => doneAnchor + query)
  t = t.replace(impAnchor, () => impAnchor + '\nimport Link from "next/link"')
  return t
})

// ---------- 3) API: campos de pago ----------
edit("route", "api/jobs/[id]/route.ts", '"payment_method" in body', "PATCH guarda payment_method, amount_paid, paid_at y collection_note", (t, errs) => {
  const re = /^([ \t]*)if \(body\.service_types\?\.length > 0\) updateData\.service_types = body\.service_types[ \t]*$/m
  const m = re.exec(t)
  if (!m) { errs.push("la linea 'if (body.service_types?.length > 0) ...'"); return null }
  const i = m[1]
  const block = [
    i + 'if ("payment_method" in body) {',
    i + '  const allowedMethods = ["cash", "check", "zelle", "card", "transfer", "invoice", "escrow", "other"]',
    i + "  if (body.payment_method !== null && !allowedMethods.includes(body.payment_method)) {",
    i + '    return NextResponse.json({ error: "Invalid payment method" }, { status: 400 })',
    i + "  }",
    i + "  updateData.payment_method = body.payment_method",
    i + "}",
    i + 'if ("amount_paid" in body) {',
    i + '  const ap = body.amount_paid === null || body.amount_paid === "" ? null : Number(body.amount_paid)',
    i + "  if (ap !== null && (!Number.isFinite(ap) || ap < 0)) {",
    i + '    return NextResponse.json({ error: "Invalid amount paid" }, { status: 400 })',
    i + "  }",
    i + "  updateData.amount_paid = ap",
    i + "}",
    i + 'if ("paid_at" in body) {',
    i + "  const pd = body.paid_at ? new Date(body.paid_at) : null",
    i + "  if (pd && isNaN(pd.getTime())) {",
    i + '    return NextResponse.json({ error: "Invalid payment date" }, { status: 400 })',
    i + "  }",
    i + "  updateData.paid_at = pd ? pd.toISOString() : null",
    i + "}",
    i + 'if ("collection_note" in body && (auth as any).profile?.role !== "technician") {',
    i + '  const cn = body.collection_note === null ? "" : String(body.collection_note)',
    i + "  updateData.collection_note = cn.trim() ? cn.slice(-2000) : null",
    i + "}",
    i + "if (amount_collected === false) {",
    i + "  updateData.payment_method = null",
    i + "  updateData.amount_paid = null",
    i + "  updateData.paid_at = null",
    i + "}",
  ].join("\n")
  const end = m.index + m[0].length
  return t.slice(0, end) + "\n" + block + t.slice(end)
})

// ---------- 4) My Jobs: el tecnico indica metodo y monto real ----------
edit("myjobs", "my-jobs/MyJobsClient.tsx", "setPayOpen", "Mark Collected pide metodo y monto", (t, errs) => {
  const ifaceAnchor = "interface JobCardProps {"
  const propAnchor = "  onToggleCollected: () => void"
  const stateAnchor = "  const [materialsDone, setMaterialsDone] = useState(false)"
  const btnAnchor = "<button onClick={onToggleCollected}"
  const notifyAnchor = "<button onClick={onNotifyOffice}"
  const propCall = "onToggleCollected={() => toggleCollected(job.id, isCollected(job))}"
  need(t, ifaceAnchor, "interface JobCardProps", errs)
  need(t, propAnchor, "tipo de onToggleCollected", errs)
  need(t, stateAnchor, "estado materialsDone", errs)
  need(t, btnAnchor, "boton Mark Collected", errs)
  need(t, notifyAnchor, "boton Notify Office", errs)
  need(t, propCall, "llamada onToggleCollected", errs)
  const fnStart = t.indexOf("async function toggleCollected(")
  if (fnStart === -1) errs.push("la funcion toggleCollected")
  if (errs.length) return null
  const fp = matchParen(t, t.indexOf("(", fnStart))
  const fo = t.indexOf("{", fp)
  const fe = matchBrace(t, fo)
  if (fp === -1 || fo === -1 || fe === -1) { errs.push("limites de toggleCollected"); return null }

  const newFn =
    "async function toggleCollected(jobId: string, currentCollected: boolean, payment?: { payment_method: string; amount_paid: number }) {\n" +
    "    const newVal = !currentCollected\n" +
    "    setCollectedMap(prev => ({ ...prev, [jobId]: newVal }))\n" +
    "    try {\n" +
    "      const body: any = { amount_collected: newVal }\n" +
    "      if (newVal && payment) {\n" +
    "        body.payment_method = payment.payment_method\n" +
    "        body.amount_paid = payment.amount_paid\n" +
    "        body.paid_at = new Date().toISOString()\n" +
    "      }\n" +
    '      const res = await fetch("/api/jobs/" + jobId, {\n' +
    '        method: "PATCH",\n' +
    '        headers: { "Content-Type": "application/json" },\n' +
    "        body: JSON.stringify(body),\n" +
    "      })\n" +
    '      if (!res.ok) throw new Error("Failed")\n' +
    "    } catch (err) {\n" +
    '      console.error("Collect error:", err)\n' +
    "      setCollectedMap(prev => ({ ...prev, [jobId]: currentCollected }))\n" +
    "    }\n" +
    "  }"
  t = t.slice(0, fnStart) + newFn + t.slice(fe + 1)

  t = t.replace(propCall, () => "onToggleCollected={(p) => toggleCollected(job.id, isCollected(job), p)}")
  t = t.replace(propAnchor, () => "  onToggleCollected: (payment?: { payment_method: string; amount_paid: number }) => void")
  t = t.replace(ifaceAnchor, () =>
    "const PAY_METHODS = [\n" +
    '  { value: "cash", label: "Cash" },\n' +
    '  { value: "check", label: "Check" },\n' +
    '  { value: "zelle", label: "Zelle" },\n' +
    '  { value: "card", label: "Card" },\n' +
    '  { value: "other", label: "Other" },\n' +
    "]\n\n" + ifaceAnchor)
  t = t.replace(stateAnchor, () =>
    stateAnchor + "\n" +
    "  const [payOpen, setPayOpen] = useState(false)\n" +
    '  const [payMethod, setPayMethod] = useState("")\n' +
    '  const [payAmount, setPayAmount] = useState(String(job.amount_to_collect ?? ""))')
  t = t.replace(btnAnchor, () => "<button onClick={() => (collected ? onToggleCollected() : setPayOpen(true))}")

  const ni = t.indexOf(notifyAnchor)
  const ci = t.lastIndexOf("{!collected && (", ni)
  if (ci === -1) { errs.push("el bloque {!collected && (...) del boton Notify Office"); return null }
  const ls = t.lastIndexOf("\n", ci) + 1
  const panel = [
    "              {payOpen && !collected && (",
    '                <div className="mb-2 rounded-lg border border-amber-300 bg-white p-3 space-y-2">',
    '                  <p className="text-xs font-semibold text-slate-600">How was it paid?</p>',
    '                  <div className="flex flex-wrap gap-1.5">',
    "                    {PAY_METHODS.map(m => (",
    '                      <button key={m.value} type="button" onClick={() => setPayMethod(m.value)}',
    '                        className={"px-3 py-1.5 rounded-full text-xs font-semibold border " + (payMethod === m.value ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-600 border-slate-200")}>',
    "                        {m.label}",
    "                      </button>",
    "                    ))}",
    "                  </div>",
    "                  <div>",
    '                    <label className="block text-xs font-semibold text-slate-500 mb-1">Amount received ($)</label>',
    '                    <input type="number" step="0.01" min="0" value={payAmount} onChange={e => setPayAmount(e.target.value)}',
    '                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />',
    "                  </div>",
    '                  <div className="flex gap-2">',
    '                    <button type="button" onClick={() => setPayOpen(false)}',
    '                      className="flex-1 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600">',
    "                      Cancel",
    "                    </button>",
    '                    <button type="button" disabled={!payMethod || payAmount === "" || isNaN(Number(payAmount)) || Number(payAmount) < 0}',
    "                      onClick={() => { onToggleCollected({ payment_method: payMethod, amount_paid: Number(payAmount) }); setPayOpen(false) }}",
    '                      className="flex-1 py-2 rounded-lg text-xs font-bold text-white bg-green-600 disabled:opacity-50">',
    "                      Confirm collected",
    "                    </button>",
    "                  </div>",
    "                </div>",
    "              )}",
    "",
  ].join("\n")
  t = t.slice(0, ls) + panel + t.slice(ls)
  return t
})

// ---------- 5) Detalle del trabajo: ver pago y notas ----------
let pageOk = false
{
  const st = load(FILES.jobpage, "jobs/[id]/page.tsx")
  if (st) {
    const re = /(\.from\("jobs"\)\s*\.select\()(["'`])([^"'`]*)\2/
    const m = re.exec(st.text)
    if (!m) warn.push("jobs/[id]/page.tsx: no encontre el .from(\"jobs\").select(\"...\").")
    else if (m[3].includes("payment_method") || m[3].trim().startsWith("*")) { pageOk = true; log.push("= jobs/[id]/page.tsx: ya pide los datos de pago") }
    else {
      st.text = st.text.replace(re, () => m[1] + m[2] + "payment_method,amount_paid,paid_at,collection_note," + m[3] + m[2])
      save(st); pageOk = true
      log.push("+ jobs/[id]/page.tsx: pide payment_method, amount_paid, paid_at y collection_note")
    }
  }
}
if (pageOk) {
  edit("jobclient", "jobs/[id]/JobDetailClient.tsx", "job.collection_note", "muestra el pago y las notas de cobro", (t, errs) => {
    const re = /(placeholder="0\.00" \/>\s*<\/div>)(\s*)(<\/div>)/
    const n = (t.match(new RegExp(re.source, "g")) || []).length
    if (n !== 1) { errs.push("el campo Amount to Collect (encontre " + n + " coincidencias)"); return null }
    const info = [
      "",
      "          {(job.payment_method || job.amount_paid != null || job.paid_at) && (",
      '            <p className="mt-1.5 text-xs text-green-700">',
      '              Paid {job.amount_paid != null ? "$" + Number(job.amount_paid).toFixed(2) : ""}',
      '              {job.payment_method ? " via " + String(job.payment_method).replace(/_/g, " ") : ""}',
      '              {job.paid_at ? " on " + new Date(job.paid_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" }) : ""}',
      "            </p>",
      "          )}",
      "          {job.collection_note && (",
      '            <div className="mt-2 max-w-md whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">',
      "              {job.collection_note}",
      "            </div>",
      "          )}",
    ].join("\n")
    return t.replace(re, (all, a, ws, c) => a + info + ws + c)
  })
} else {
  warn.push("No se toco JobDetailClient.tsx porque page.tsx no pudo pedir los datos de pago.")
}

// ---------- 6) Reports: lo cobrado usa el monto real ----------
edit("reports", "reports/page.tsx", "amount_paid", "'Marked Collected' suma el monto real recibido cuando existe", (t, errs) => {
  const selFind = "scheduled_at,amount_to_collect,amount_collected,customers(name,phone_primary)"
  const totFind =
    "  const totalCollected = jobList\n" +
    "    .filter((j: any) => j.amount_collected)\n" +
    "    .reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)"
  need(t, selFind, "select de trabajos", errs)
  need(t, totFind, "calculo de totalCollected", errs)
  if (errs.length) return null
  t = t.replace(selFind, () => "scheduled_at,amount_to_collect,amount_collected,amount_paid,customers(name,phone_primary)")
  t = t.replace(totFind, () =>
    "  const totalCollected = jobList\n" +
    "    .filter((j: any) => j.amount_collected)\n" +
    "    .reduce((sum: number, j: any) => sum + (j.amount_paid != null ? Number(j.amount_paid) || 0 : Number(j.amount_to_collect) || 0), 0)")
  return t
})

console.log(log.join("\n"))
if (warn.length) console.log("\nAVISOS:\n" + warn.map((w) => " ! " + w).join("\n"))
console.log(warn.length ? "\nRevisa los avisos antes de hacer deploy." : "\nListo. Ahora: npm run build")
process.exit(warn.length ? 2 : 0)