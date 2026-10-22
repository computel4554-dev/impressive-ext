#!/usr/bin/env node
// Permite cambiar la direccion (propiedad) de un trabajo al editarlo.
// Uso (desde la raiz del proyecto):  node scripts/patch-edit-address.mjs
// Se puede correr varias veces. Guarda copias de respaldo en la carpeta temporal.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const FILES = {
  page: path.join(ROOT, "src", "app", "(dashboard)", "jobs", "[id]", "page.tsx"),
  client: path.join(ROOT, "src", "app", "(dashboard)", "jobs", "[id]", "JobDetailClient.tsx"),
  route: path.join(ROOT, "src", "app", "api", "jobs", "[id]", "route.ts"),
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
function once(t, find, what, errs) {
  const n = count(t, find)
  if (n !== 1) { errs.push("'" + what + "' (encontre " + n + " coincidencias, esperaba 1)"); return false }
  return true
}

// ---------- 1) jobs/[id]/page.tsx : cargar las direcciones del cliente ----------
let pageOk = false
{
  const st = load(FILES.page, "jobs/[id]/page.tsx")
  if (st) {
    if (st.text.includes("properties={properties")) { pageOk = true; log.push("= page.tsx: ya carga las direcciones") }
    else {
      const errs = []
      let t = st.text
      const re = /(\.from\("jobs"\)\s*\.select\()(["'`])([^"'`]*)\2/
      const m = re.exec(t)
      if (!m) errs.push("el .from(\"jobs\").select(\"...\")")
      else if (!/(^|,)\s*property_id\s*(,|$)/.test(m[3]) && !m[3].trim().startsWith("*")) {
        t = t.replace(re, () => m[1] + m[2] + "property_id," + m[3] + m[2])
      }
      const anchor = "  const { data: technicians } = await supabase"
      const ret = "return <JobDetailClient job={job} technicians={technicians || []} />"
      if (once(t, anchor, "consulta de technicians", errs) && once(t, ret, "return <JobDetailClient ...>", errs)) {
        const block =
          "  const customerId = (job as any).customers?.id\n" +
          "  const { data: properties } = customerId\n" +
          '    ? await supabase.from("customer_properties").select("id,address,city,state,zip").eq("customer_id", customerId).order("address")\n' +
          "    : { data: [] as any[] }\n\n"
        t = t.replace(anchor, () => block + anchor)
        t = t.replace(ret, () => "return <JobDetailClient job={job} technicians={technicians || []} properties={properties || []} />")
      }
      if (errs.length) warn.push("page.tsx: no pude aplicar: " + errs.join("; ") + ". No se cambio nada en este archivo.")
      else { st.text = t; save(st); pageOk = true; log.push("+ page.tsx: carga las direcciones del cliente y property_id") }
    }
  }
}

// ---------- 2) api/jobs/[id]/route.ts : guardar property_id ----------
let routeOk = false
{
  const st = load(FILES.route, "api/jobs/[id]/route.ts")
  if (st) {
    if (st.text.includes('"property_id" in body')) { routeOk = true; log.push("= route.ts: ya guardaba property_id") }
    else {
      const errs = []
      let t = st.text
      const re1 = /^([ \t]*)if \(body\.service_types\?\.length > 0\) updateData\.service_types = body\.service_types[ \t]*$/m
      const m1 = re1.exec(t)
      const re2 = /const address = \(currentJob\?\.customer_properties as any\)\?\.address \|\| ""(\s*\n\s*)const gcalEventId = await syncJobToCalendar\(\{/
      const m2 = re2.exec(t)
      if (!m1) errs.push("la linea 'if (body.service_types?.length > 0) ...'")
      if (!m2) errs.push("el bloque de Google Calendar (const address ... const gcalEventId)")
      if (!errs.length) {
        const i = m1[1]
        const block = [
          i + 'if ("property_id" in body && (auth as any).profile?.role !== "technician") {',
          i + "  const pid = body.property_id || null",
          i + "  if (pid) {",
          i + "    const { data: prop } = await supabase",
          i + '      .from("customer_properties")',
          i + '      .select("id")',
          i + '      .eq("id", pid)',
          i + '      .eq("customer_id", currentJob?.customer_id)',
          i + "      .maybeSingle()",
          i + "    if (!prop) {",
          i + '      return NextResponse.json({ error: "That address does not belong to this customer" }, { status: 400 })',
          i + "    }",
          i + "  }",
          i + "  updateData.property_id = pid",
          i + "}",
        ].join("\n")
        // primero el segundo reemplazo (mas abajo en el archivo) para no mover indices
        const gcalRepl =
          'let address = (currentJob?.customer_properties as any)?.address || ""\n' +
          "      if (updateData.property_id !== undefined) {\n" +
          "        if (updateData.property_id) {\n" +
          '          const { data: np } = await supabase.from("customer_properties").select("address").eq("id", updateData.property_id).maybeSingle()\n' +
          '          address = np?.address || ""\n' +
          "        } else {\n" +
          '          address = ""\n' +
          "        }\n" +
          "      }" + m2[1] + "const gcalEventId = await syncJobToCalendar({"
        t = t.slice(0, m2.index) + gcalRepl + t.slice(m2.index + m2[0].length)
        const end1 = m1.index + m1[0].length
        t = t.slice(0, end1) + "\n" + block + t.slice(end1)
        st.text = t; save(st); routeOk = true
        log.push("+ route.ts: PATCH guarda property_id (valida que sea del cliente; solo owner y dispatcher) y actualiza Google Calendar")
      } else warn.push("route.ts: no pude aplicar: " + errs.join("; ") + ". No se cambio nada en este archivo.")
    }
  }
}

// ---------- 3) JobDetailClient.tsx : selector de direccion ----------
if (!pageOk || !routeOk) {
  warn.push("No se toco JobDetailClient.tsx porque page.tsx o route.ts no se pudieron actualizar (el selector no guardaria nada).")
} else {
  const st = load(FILES.client, "jobs/[id]/JobDetailClient.tsx")
  if (st) {
    if (st.text.includes("setPropertyId")) log.push("= JobDetailClient: ya tenia el selector de direccion")
    else {
      const errs = []
      let t = st.text
      const sig = "export default function JobDetailClient({ job, technicians }: { job: any, technicians: any[] }) {"
      const stateAnchor = '  const [amountToCollect, setAmountToCollect] = useState(String(job.amount_to_collect ?? ""))'
      const bodyAnchor = "amount_to_collect: amountToCollect ? parseFloat(amountToCollect) : null,"
      const savedAnchor = "      setSaved(true)\n      setTimeout(() => setSaved(false), 2000)"
      const label = "<label className={labelClass}>Assign Technician</label>"
      once(t, sig, "firma del componente", errs)
      once(t, stateAnchor, "estado amountToCollect", errs)
      once(t, bodyAnchor, "cuerpo del PATCH", errs)
      once(t, savedAnchor, "bloque setSaved", errs)
      once(t, label, "campo Assign Technician", errs)
      if (!errs.length) {
        t = t.replace(sig, () => "export default function JobDetailClient({ job, technicians, properties = [] }: { job: any, technicians: any[], properties?: any[] }) {")
        t = t.replace(stateAnchor, () => stateAnchor + '\n  const [propertyId, setPropertyId] = useState(job.property_id || "")')
        t = t.replace(bodyAnchor, () => bodyAnchor + '\n          ...(propertyId !== (job.property_id || "") ? { property_id: propertyId || null } : {}),')
        t = t.replace(savedAnchor, () => '      if (propertyId !== (job.property_id || "")) router.refresh()\n' + savedAnchor)
        const li = t.indexOf(label)
        const di = t.lastIndexOf("<div>", li)
        const ls = t.lastIndexOf("\n", di) + 1
        const ui = [
          "        <div>",
          '          <label className={labelClass}>Service Address</label>',
          "          <select value={propertyId} onChange={e => setPropertyId(e.target.value)} className={inputClass}>",
          '            <option value="">— No address —</option>',
          "            {propertyId && !properties.some((p: any) => p.id === propertyId) && (",
          "              <option value={propertyId}>",
          '                {(job.customer_properties?.address || "Current address") + " (current)"}',
          "              </option>",
          "            )}",
          "            {properties.map((p: any) => (",
          "              <option key={p.id} value={p.id}>",
          '                {[p.address, p.city, p.state].filter(Boolean).join(", ")}',
          "              </option>",
          "            ))}",
          "          </select>",
          "          {customer?.id && (",
          '            <a href={"/customers/" + customer.id} target="_blank" rel="noreferrer"',
          '              className="inline-block mt-1.5 text-xs text-blue-600 hover:underline">',
          "              Need a new address? Add it in the customer page",
          "            </a>",
          "          )}",
          "        </div>",
          "",
          "",
        ].join("\n")
        t = t.slice(0, ls) + ui + t.slice(ls)
        st.text = t; save(st)
        log.push("+ JobDetailClient: selector 'Service Address' en Update Job")
      } else warn.push("JobDetailClient.tsx: no pude aplicar: " + errs.join("; ") + ". No se cambio nada en este archivo.")
    }
  }
}

console.log(log.join("\n"))
if (warn.length) console.log("\nAVISOS:\n" + warn.map((w) => " ! " + w).join("\n"))
console.log(warn.length ? "\nRevisa los avisos antes de hacer deploy." : "\nListo. Ahora: npm run build")
process.exit(warn.length ? 2 : 0)