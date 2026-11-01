#!/usr/bin/env node
// Hold + Tent size + Sub Contractors (Sub Payables)
// Uso (desde la raiz del proyecto):  node scripts/patch-hold-subs.mjs
// Antes hay que correr en Supabase los 2 bloques de SQL (status on_hold y columnas nuevas).
// Todo o nada: si algun archivo no coincide, no se cambia NADA. Se puede correr varias veces.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = process.cwd()
const S = (...p) => path.join(ROOT, "src", ...p)
const stamp = Date.now()
const warn = []
const log = []
const pending = [] // { file, label, text, raw, hasBom, eol, isNew }

const NEW_FILES = {
  "src/app/(dashboard)/technicians/SubToggle.tsx": "\"use client\"\nimport { useState } from \"react\"\nimport { useRouter } from \"next/navigation\"\n\nexport default function SubToggle({ id, initial }: { id: string; initial: boolean }) {\n  const router = useRouter()\n  const [on, setOn] = useState(initial)\n  const [busy, setBusy] = useState(false)\n  const [failed, setFailed] = useState(false)\n\n  async function toggle() {\n    const next = !on\n    setBusy(true)\n    setFailed(false)\n    setOn(next)\n    try {\n      const res = await fetch(\"/api/technicians/\" + id, {\n        method: \"PATCH\",\n        headers: { \"Content-Type\": \"application/json\" },\n        body: JSON.stringify({ is_subcontractor: next }),\n      })\n      if (!res.ok) throw new Error(\"save failed\")\n      router.refresh()\n    } catch {\n      setOn(!next)\n      setFailed(true)\n    } finally {\n      setBusy(false)\n    }\n  }\n\n  return (\n    <button type=\"button\" onClick={toggle} disabled={busy}\n      title=\"Mark this technician as a sub contractor to track what you owe them\"\n      className={\"mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors \" +\n        (on ? \"bg-amber-100 text-amber-800 border-amber-300\" : \"bg-white text-slate-400 border-slate-200 hover:border-slate-300\")}>\n      <span className={\"w-1.5 h-1.5 rounded-full \" + (on ? \"bg-amber-500\" : \"bg-slate-300\")}></span>\n      {failed ? \"Could not save\" : on ? \"Sub Contractor\" : \"Mark as Sub Contractor\"}\n    </button>\n  )\n}\n",
  "src/app/api/technicians/[id]/route.ts": "import { NextRequest, NextResponse } from \"next/server\"\nimport { createAdminClient } from \"@/lib/supabase/admin\"\nimport { requireRole } from \"@/lib/api-auth\"\n\nexport async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {\n  const auth = await requireRole([\"owner\", \"dispatcher\"])\n  if (auth.error) return auth.error\n  try {\n    const body = await request.json()\n    if (typeof body.is_subcontractor !== \"boolean\") {\n      return NextResponse.json({ error: \"is_subcontractor must be true or false\" }, { status: 400 })\n    }\n    const supabase = createAdminClient()\n    const { error } = await supabase\n      .from(\"technicians\")\n      .update({ is_subcontractor: body.is_subcontractor })\n      .eq(\"id\", params.id)\n    if (error) return NextResponse.json({ error: error.message }, { status: 500 })\n    return NextResponse.json({ success: true })\n  } catch (err: any) {\n    return NextResponse.json({ error: err.message }, { status: 500 })\n  }\n}\n",
  "src/app/api/sub-payments/route.ts": "import { NextRequest, NextResponse } from \"next/server\"\nimport { createAdminClient } from \"@/lib/supabase/admin\"\nimport { requireRole } from \"@/lib/api-auth\"\nimport { laToDate } from \"@/lib/la-time\"\n\nconst ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i\n\n// Marca como pagados (o deshace) los trabajos de subcontratistas.\nexport async function POST(request: NextRequest) {\n  const auth = await requireRole([\"owner\", \"dispatcher\"])\n  if (auth.error) return auth.error\n  try {\n    const body = await request.json()\n    const ids: string[] = Array.isArray(body.job_ids) ? body.job_ids : []\n    if (ids.length === 0 || ids.length > 300 || !ids.every((x) => typeof x === \"string\" && ID_RE.test(x))) {\n      return NextResponse.json({ error: \"Invalid job list\" }, { status: 400 })\n    }\n    const supabase = createAdminClient()\n\n    if (body.paid === false) {\n      const { error } = await supabase\n        .from(\"jobs\")\n        .update({ sub_paid_at: null, sub_paid_note: null })\n        .in(\"id\", ids)\n      if (error) return NextResponse.json({ error: error.message }, { status: 500 })\n      return NextResponse.json({ success: true })\n    }\n\n    let paidAt = new Date()\n    if (body.paid_at) {\n      const m = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(body.paid_at))\n      if (!m) return NextResponse.json({ error: \"Invalid payment date\" }, { status: 400 })\n      paidAt = laToDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0)\n    }\n    const method = String(body.method || \"\").trim().slice(0, 40)\n    const note = String(body.note || \"\").trim().slice(0, 300)\n    const label = [method, note].filter(Boolean).join(\": \") || null\n\n    const { data, error } = await supabase\n      .from(\"jobs\")\n      .update({ sub_paid_at: paidAt.toISOString(), sub_paid_note: label })\n      .in(\"id\", ids)\n      .gt(\"sub_amount\", 0)\n      .is(\"sub_paid_at\", null)\n      .select(\"id\")\n    if (error) return NextResponse.json({ error: error.message }, { status: 500 })\n    return NextResponse.json({\n      success: true,\n      paid_ids: (data || []).map((r: any) => r.id),\n      paid_at: paidAt.toISOString(),\n      note: label,\n    })\n  } catch (err: any) {\n    return NextResponse.json({ error: err.message }, { status: 500 })\n  }\n}\n",
  "src/app/(dashboard)/sub-payables/page.tsx": "import { createClient } from \"@/lib/supabase/server\"\nimport { serviceLabels } from \"@/lib/service-config\"\nimport { redirect } from \"next/navigation\"\nimport SubPayablesClient from \"./SubPayablesClient\"\n\nexport default async function SubPayablesPage() {\n  const supabase = await createClient()\n\n  const { data: { user } } = await supabase.auth.getUser()\n  if (user) {\n    const { data: profile } = await supabase\n      .from(\"users\")\n      .select(\"role\")\n      .eq(\"auth_id\", user.id)\n      .single()\n    if (profile?.role === \"technician\") redirect(\"/my-jobs\")\n  }\n\n  const { data: jobs } = await supabase\n    .from(\"jobs\")\n    .select(\"id,job_number,scheduled_at,service_type,service_types,amount_to_collect,sub_amount,sub_paid_at,sub_paid_note,customers(name),customer_properties(address,city),technicians!inner(id,is_subcontractor,users(full_name))\")\n    .eq(\"status\", \"completed\")\n    .eq(\"technicians.is_subcontractor\", true)\n    .order(\"scheduled_at\", { ascending: false })\n    .limit(2000)\n\n  const rows = (jobs || []).map((j: any) => {\n    const types: string[] = j.service_types?.length ? j.service_types : [j.service_type]\n    return {\n      id: j.id as string,\n      job_number: j.job_number as string,\n      customer: ((j.customers as any)?.name || \"-\") as string,\n      address: [(j.customer_properties as any)?.address, (j.customer_properties as any)?.city].filter(Boolean).join(\", \"),\n      service: types.map((s: string) => serviceLabels[s] || s).join(\", \"),\n      serviced_at: (j.scheduled_at || null) as string | null,\n      sub_id: ((j.technicians as any)?.id || \"\") as string,\n      sub_name: ((j.technicians as any)?.users?.full_name || \"Unknown\") as string,\n      job_total: Number(j.amount_to_collect) || 0,\n      sub_amount: j.sub_amount === null || j.sub_amount === undefined ? null : Number(j.sub_amount),\n      paid_at: (j.sub_paid_at || null) as string | null,\n      paid_note: (j.sub_paid_note || \"\") as string,\n    }\n  })\n\n  return <SubPayablesClient initialRows={rows} />\n}\n",
  "src/app/(dashboard)/sub-payables/SubPayablesClient.tsx": "\"use client\"\nimport { useMemo, useState } from \"react\"\nimport Link from \"next/link\"\n\ntype Row = {\n  id: string\n  job_number: string\n  customer: string\n  address: string\n  service: string\n  serviced_at: string | null\n  sub_id: string\n  sub_name: string\n  job_total: number\n  sub_amount: number | null\n  paid_at: string | null\n  paid_note: string\n}\n\nconst METHODS = [\"Zelle\", \"Check\", \"Cash\", \"Transfer\", \"Other\"]\n\nfunction money(n: number) {\n  return \"$\" + n.toLocaleString(\"en-US\", { minimumFractionDigits: 2, maximumFractionDigits: 2 })\n}\nfunction fmtDate(iso: string | null) {\n  if (!iso) return \"-\"\n  return new Date(iso).toLocaleDateString(\"en-US\", { month: \"short\", day: \"numeric\", year: \"numeric\", timeZone: \"America/Los_Angeles\" })\n}\nfunction todayLA() {\n  return new Date().toLocaleDateString(\"en-CA\", { timeZone: \"America/Los_Angeles\" })\n}\n\nexport default function SubPayablesClient({ initialRows }: { initialRows: Row[] }) {\n  const [rows, setRows] = useState<Row[]>(initialRows)\n  const [tab, setTab] = useState<\"owed\" | \"paid\">(\"owed\")\n  const [subFilter, setSubFilter] = useState(\"\")\n  const [selected, setSelected] = useState<Record<string, boolean>>({})\n  const [drafts, setDrafts] = useState<Record<string, string>>({})\n  const [payOpen, setPayOpen] = useState(false)\n  const [payDate, setPayDate] = useState(todayLA())\n  const [payMethod, setPayMethod] = useState(\"Zelle\")\n  const [payNote, setPayNote] = useState(\"\")\n  const [busy, setBusy] = useState(false)\n  const [error, setError] = useState(\"\")\n\n  const subs = useMemo(() => {\n    const m = new Map<string, string>()\n    rows.forEach(r => m.set(r.sub_id, r.sub_name))\n    return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1]))\n  }, [rows])\n\n  const inScope = rows.filter(r => !subFilter || r.sub_id === subFilter)\n  const owed = inScope.filter(r => !r.paid_at)\n  const paid = inScope.filter(r => !!r.paid_at)\n  const owedWithAmount = owed.filter(r => (r.sub_amount || 0) > 0)\n  const missing = owed.filter(r => !r.sub_amount)\n  const totalOwed = owedWithAmount.reduce((s, r) => s + (r.sub_amount || 0), 0)\n  const cutoff = Date.now() - 30 * 86400000\n  const paidLast30 = paid\n    .filter(r => r.paid_at && new Date(r.paid_at).getTime() >= cutoff)\n    .reduce((s, r) => s + (r.sub_amount || 0), 0)\n\n  const visible = tab === \"owed\" ? owed : paid\n  const groups = useMemo(() => {\n    const g = new Map<string, { name: string; rows: Row[] }>()\n    visible.forEach(r => {\n      if (!g.has(r.sub_id)) g.set(r.sub_id, { name: r.sub_name, rows: [] })\n      g.get(r.sub_id)!.rows.push(r)\n    })\n    return Array.from(g.values()).sort((a, b) => a.name.localeCompare(b.name))\n  }, [visible])\n\n  const selectedIds = owedWithAmount.filter(r => selected[r.id]).map(r => r.id)\n  const selectedTotal = owedWithAmount.filter(r => selected[r.id]).reduce((s, r) => s + (r.sub_amount || 0), 0)\n\n  function toggle(id: string) {\n    setSelected(prev => ({ ...prev, [id]: !prev[id] }))\n  }\n  function selectAllFor(list: Row[]) {\n    const payable = list.filter(r => (r.sub_amount || 0) > 0)\n    const allOn = payable.length > 0 && payable.every(r => selected[r.id])\n    setSelected(prev => {\n      const next = { ...prev }\n      payable.forEach(r => { next[r.id] = !allOn })\n      return next\n    })\n  }\n\n  async function saveAmount(row: Row) {\n    const raw = drafts[row.id]\n    if (raw === undefined) return\n    const val = raw.trim() === \"\" ? null : Number(raw)\n    if (val !== null && (!Number.isFinite(val) || val < 0)) { setError(\"Invalid amount\"); return }\n    if (val === row.sub_amount) { setDrafts(p => { const n = { ...p }; delete n[row.id]; return n }); return }\n    setError(\"\")\n    try {\n      const res = await fetch(\"/api/jobs/\" + row.id, {\n        method: \"PATCH\",\n        headers: { \"Content-Type\": \"application/json\" },\n        body: JSON.stringify({ sub_amount: val }),\n      })\n      const data = await res.json()\n      if (!res.ok) throw new Error(data.error || \"Could not save\")\n      setRows(prev => prev.map(r => (r.id === row.id ? { ...r, sub_amount: val } : r)))\n      setDrafts(p => { const n = { ...p }; delete n[row.id]; return n })\n    } catch (e: any) {\n      setError(e.message)\n    }\n  }\n\n  async function markPaid() {\n    if (selectedIds.length === 0) return\n    setBusy(true)\n    setError(\"\")\n    try {\n      const res = await fetch(\"/api/sub-payments\", {\n        method: \"POST\",\n        headers: { \"Content-Type\": \"application/json\" },\n        body: JSON.stringify({ job_ids: selectedIds, paid: true, paid_at: payDate, method: payMethod, note: payNote }),\n      })\n      const data = await res.json()\n      if (!res.ok) throw new Error(data.error || \"Could not save\")\n      const done = new Set<string>(data.paid_ids || [])\n      setRows(prev => prev.map(r => (done.has(r.id) ? { ...r, paid_at: data.paid_at, paid_note: data.note || \"\" } : r)))\n      setSelected({})\n      setPayOpen(false)\n      setPayNote(\"\")\n    } catch (e: any) {\n      setError(e.message)\n    } finally {\n      setBusy(false)\n    }\n  }\n\n  async function undo(row: Row) {\n    setBusy(true)\n    setError(\"\")\n    try {\n      const res = await fetch(\"/api/sub-payments\", {\n        method: \"POST\",\n        headers: { \"Content-Type\": \"application/json\" },\n        body: JSON.stringify({ job_ids: [row.id], paid: false }),\n      })\n      const data = await res.json()\n      if (!res.ok) throw new Error(data.error || \"Could not save\")\n      setRows(prev => prev.map(r => (r.id === row.id ? { ...r, paid_at: null, paid_note: \"\" } : r)))\n    } catch (e: any) {\n      setError(e.message)\n    } finally {\n      setBusy(false)\n    }\n  }\n\n  const card = \"bg-white rounded-xl border border-slate-200 shadow-sm\"\n\n  return (\n    <div className=\"p-6 space-y-5 max-w-5xl\">\n      <div>\n        <h1 className=\"text-2xl font-bold text-slate-900\">Sub Payables</h1>\n        <p className=\"text-sm text-slate-500 mt-0.5\">What you owe sub contractors for completed jobs</p>\n      </div>\n\n      <div className=\"grid grid-cols-2 lg:grid-cols-4 gap-3\">\n        <div className={card + \" p-4\"}>\n          <p className=\"text-xs text-slate-400\">Total owed</p>\n          <p className=\"text-2xl font-bold text-amber-600\">{money(totalOwed)}</p>\n        </div>\n        <div className={card + \" p-4\"}>\n          <p className=\"text-xs text-slate-400\">Jobs to pay</p>\n          <p className=\"text-2xl font-bold text-slate-900\">{owedWithAmount.length}</p>\n        </div>\n        <div className={card + \" p-4\"}>\n          <p className=\"text-xs text-slate-400\">Missing amount</p>\n          <p className={\"text-2xl font-bold \" + (missing.length > 0 ? \"text-red-600\" : \"text-slate-900\")}>{missing.length}</p>\n        </div>\n        <div className={card + \" p-4\"}>\n          <p className=\"text-xs text-slate-400\">Paid, last 30 days</p>\n          <p className=\"text-2xl font-bold text-green-600\">{money(paidLast30)}</p>\n        </div>\n      </div>\n\n      <div className=\"flex flex-wrap items-center gap-3\">\n        <div className=\"inline-flex rounded-lg border border-slate-200 bg-white p-0.5\">\n          {([\"owed\", \"paid\"] as const).map(t => (\n            <button key={t} type=\"button\" onClick={() => setTab(t)}\n              className={\"px-4 py-1.5 rounded-md text-sm font-semibold \" + (tab === t ? \"bg-blue-600 text-white\" : \"text-slate-500\")}>\n              {t === \"owed\" ? \"Owed\" : \"Paid\"}\n            </button>\n          ))}\n        </div>\n        <select value={subFilter} onChange={e => setSubFilter(e.target.value)}\n          className=\"px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white\">\n          <option value=\"\">All sub contractors</option>\n          {subs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}\n        </select>\n        {subs.length === 0 && (\n          <Link href=\"/technicians\" className=\"text-sm text-blue-600 hover:underline\">\n            No sub contractors yet. Mark them in Technicians\n          </Link>\n        )}\n      </div>\n\n      {error && <div className=\"px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700\">{error}</div>}\n\n      {tab === \"owed\" && selectedIds.length > 0 && (\n        <div className={card + \" p-4 border-blue-200 bg-blue-50\"}>\n          {!payOpen ? (\n            <div className=\"flex flex-wrap items-center gap-3\">\n              <p className=\"text-sm font-semibold text-slate-800\">\n                {selectedIds.length} job{selectedIds.length !== 1 ? \"s\" : \"\"} selected - {money(selectedTotal)}\n              </p>\n              <button type=\"button\" onClick={() => setPayOpen(true)}\n                className=\"ml-auto px-4 py-2 rounded-lg text-sm font-semibold text-white bg-blue-600\">\n                Mark paid\n              </button>\n            </div>\n          ) : (\n            <div className=\"space-y-3\">\n              <p className=\"text-sm font-semibold text-slate-800\">Pay {money(selectedTotal)} for {selectedIds.length} job{selectedIds.length !== 1 ? \"s\" : \"\"}</p>\n              <div className=\"grid grid-cols-1 sm:grid-cols-3 gap-3\">\n                <input type=\"date\" value={payDate} onChange={e => setPayDate(e.target.value)}\n                  className=\"px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white\" />\n                <select value={payMethod} onChange={e => setPayMethod(e.target.value)}\n                  className=\"px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white\">\n                  {METHODS.map(m => <option key={m} value={m}>{m}</option>)}\n                </select>\n                <input type=\"text\" value={payNote} onChange={e => setPayNote(e.target.value)} placeholder=\"Note (check #, Zelle ref...)\"\n                  className=\"px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white\" />\n              </div>\n              <div className=\"flex gap-2\">\n                <button type=\"button\" onClick={markPaid} disabled={busy}\n                  className=\"px-4 py-2 rounded-lg text-sm font-semibold text-white bg-green-600 disabled:opacity-60\">\n                  {busy ? \"Saving...\" : \"Confirm payment\"}\n                </button>\n                <button type=\"button\" onClick={() => setPayOpen(false)}\n                  className=\"px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 bg-white border border-slate-200\">\n                  Cancel\n                </button>\n              </div>\n            </div>\n          )}\n        </div>\n      )}\n\n      {groups.length === 0 ? (\n        <div className={card + \" py-12 text-center text-sm text-slate-400\"}>\n          {tab === \"owed\" ? \"Nothing owed. All caught up.\" : \"No payments recorded yet.\"}\n        </div>\n      ) : (\n        groups.map(g => {\n          const gOwed = g.rows.filter(r => (r.sub_amount || 0) > 0).reduce((s, r) => s + (r.sub_amount || 0), 0)\n          return (\n            <div key={g.name} className={card + \" overflow-hidden\"}>\n              <div className=\"px-5 py-3 border-b border-slate-100 flex items-center gap-3 bg-slate-50\">\n                <h2 className=\"font-bold text-slate-800\">{g.name}</h2>\n                <span className=\"text-xs text-slate-400\">{g.rows.length} job{g.rows.length !== 1 ? \"s\" : \"\"}</span>\n                <span className=\"ml-auto text-sm font-bold text-slate-800\">{money(gOwed)}</span>\n                {tab === \"owed\" && (\n                  <button type=\"button\" onClick={() => selectAllFor(g.rows)}\n                    className=\"text-xs font-semibold text-blue-600 hover:underline\">\n                    Select all\n                  </button>\n                )}\n              </div>\n              <div className=\"divide-y divide-slate-50\">\n                {g.rows.map(r => (\n                  <div key={r.id} className=\"px-5 py-3 flex flex-wrap items-center gap-3\">\n                    {tab === \"owed\" && (\n                      <input type=\"checkbox\" checked={!!selected[r.id]} disabled={!(r.sub_amount && r.sub_amount > 0)}\n                        onChange={() => toggle(r.id)} className=\"h-4 w-4\" />\n                    )}\n                    <div className=\"flex-1 min-w-[200px]\">\n                      <p className=\"text-sm font-semibold text-slate-800 truncate\">{r.customer}</p>\n                      <p className=\"text-xs text-slate-400 truncate\">\n                        <Link href={\"/jobs/\" + r.id} className=\"hover:underline\">{r.job_number}</Link>\n                        {\" - \"}{fmtDate(r.serviced_at)}{\" - \"}{r.service}\n                      </p>\n                      {r.address && <p className=\"text-xs text-slate-400 truncate\">{r.address}</p>}\n                    </div>\n                    {r.job_total > 0 && (\n                      <span className=\"text-xs text-slate-400\" title=\"Amount the customer owes for this job\">Job {money(r.job_total)}</span>\n                    )}\n                    {tab === \"owed\" ? (\n                      <div className=\"relative w-32\">\n                        <span className=\"absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm\">$</span>\n                        <input type=\"number\" step=\"0.01\" min=\"0\" placeholder=\"Set amount\"\n                          value={drafts[r.id] !== undefined ? drafts[r.id] : (r.sub_amount ?? \"\")}\n                          onChange={e => setDrafts(p => ({ ...p, [r.id]: e.target.value }))}\n                          onBlur={() => saveAmount(r)}\n                          className={\"w-full pl-6 pr-2 py-1.5 rounded-lg border text-sm bg-white \" + (r.sub_amount ? \"border-slate-200\" : \"border-red-300\")} />\n                      </div>\n                    ) : (\n                      <div className=\"text-right\">\n                        <p className=\"text-sm font-bold text-green-700\">{money(r.sub_amount || 0)}</p>\n                        <p className=\"text-xs text-slate-400\">{fmtDate(r.paid_at)}{r.paid_note ? \" - \" + r.paid_note : \"\"}</p>\n                      </div>\n                    )}\n                    {tab === \"paid\" && (\n                      <button type=\"button\" onClick={() => undo(r)} disabled={busy}\n                        className=\"text-xs font-semibold text-slate-400 hover:text-red-600\">\n                        Undo\n                      </button>\n                    )}\n                  </div>\n                ))}\n              </div>\n            </div>\n          )\n        })\n      )}\n    </div>\n  )\n}\n",
}

function load(file) {
  const raw = fs.readFileSync(file)
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf
  const text = raw.toString("utf8").replace(/^﻿/, "")
  if (text.includes("�")) return { bad: true }
  const eol = text.includes("\r\n") ? "\r\n" : "\n"
  return { raw, hasBom, eol, text: text.replace(/\r\n/g, "\n") }
}

// ops: { find: string | RegExp, mode: "after" | "before" | "replace", text }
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

// ---------------------------------------------------------------- 1) Trabajo: detalle
edit("src/app/(dashboard)/jobs/[id]/JobDetailClient.tsx", "tent_size_cuft", [
  { find: /^[ \t]*\{ value: "customer_no_show",[^\n]*\},?[ \t]*$/m, mode: "after",
    text: '\n  { value: "on_hold",           label: "On Hold",           color: "bg-amber-100 text-amber-800 border-amber-300" },' },
  { find: 'const [serviceSubtype, setServiceSubtype] = useState(job.service_subtype || "seller")', mode: "after",
    text: '\n  const [tentSize, setTentSize] = useState(job.tent_size_cuft ? String(job.tent_size_cuft) : "")\n  const [holdReason, setHoldReason] = useState(job.hold_reason || "")\n  const [subAmount, setSubAmount] = useState(job.sub_amount != null ? String(job.sub_amount) : "")' },
  { find: "const currentStatus = statusOptions.find(s => s.value === status)", mode: "after",
    text: '\n  const selectedTech = technicians.find((t: any) => t.id === techId)\n  const isSub = !!selectedTech?.is_subcontractor' },
  { find: "          amount_to_collect: amountToCollect ? parseFloat(amountToCollect) : null,", mode: "after",
    text: '\n          tent_size_cuft: selectedServices.includes("tenting_preparing_details") && tentSize ? parseInt(tentSize) : null,\n          hold_reason: status === "on_hold" ? holdReason : null,\n          ...(isSub ? { sub_amount: subAmount ? parseFloat(subAmount) : null } : {}),' },
  { find: /^[ \t]*<div>\n[ \t]*<label className=\{labelClass\}>Office Notes<\/label>/m, mode: "before",
    text: [
      '        {selectedServices.includes("tenting_preparing_details") && (',
      '          <div className="bg-fuchsia-50 border border-fuchsia-200 rounded-xl p-4">',
      '            <label className={labelClass}>Tent Size (cubic feet)</label>',
      '            <div className="relative max-w-xs">',
      '              <input type="number" min="0" step="1" value={tentSize}',
      '                onChange={e => setTentSize(e.target.value)}',
      '                className={inputClass + " pr-14"} placeholder="e.g. 18500" />',
      '              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">cu ft</span>',
      '            </div>',
      '          </div>',
      '        )}',
      '',
      '        {status === "on_hold" && (',
      '          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">',
      '            <label className={labelClass}>Why is this job on hold?</label>',
      '            <input type="text" value={holdReason} maxLength={500}',
      '              onChange={e => setHoldReason(e.target.value)}',
      '              className={inputClass} placeholder="Waiting for escrow, customer asked to wait, permit..." />',
      '          </div>',
      '        )}',
      '',
      '        {isSub && (',
      '          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">',
      '            <label className={labelClass}>',
      '              Amount owed to {selectedTech?.users?.full_name || "sub contractor"} ($)',
      '              {job.sub_paid_at && (',
      '                <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-green-600 normal-case tracking-normal">',
      '                  Paid {new Date(job.sub_paid_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" })}',
      '                </span>',
      '              )}',
      '            </label>',
      '            <div className="relative max-w-xs">',
      '              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">$</span>',
      '              <input type="number" step="0.01" min="0" value={subAmount}',
      '                onChange={e => setSubAmount(e.target.value)}',
      '                className="w-full pl-7 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"',
      '                placeholder="0.00" />',
      '            </div>',
      '            <p className="text-xs text-slate-500 mt-1">Shows up in Sub Payables once the job is completed.</p>',
      '            {job.sub_paid_note && <p className="text-xs text-slate-500 mt-1">{job.sub_paid_note}</p>}',
      '          </div>',
      '        )}',
      '',
      '',
    ].join("\n") },
])

edit("src/app/(dashboard)/jobs/[id]/page.tsx", "tent_size_cuft", [
  { find: '.select("payment_method,amount_paid,', mode: "replace",
    text: '.select("tent_size_cuft,hold_reason,sub_amount,sub_paid_at,sub_paid_note,payment_method,amount_paid,' },
  { find: '.select("id,color_hex,users(full_name)")', mode: "replace",
    text: '.select("id,color_hex,is_subcontractor,users(full_name)")' },
])

// ---------------------------------------------------------------- 2) API de trabajos
edit("src/app/api/jobs/[id]/route.ts", "tent_size_cuft", [
  { find: /^[ \t]*const \{ error \} = await supabase\n[ \t]*\.from\("jobs"\)\n[ \t]*\.update\(updateData\)/m, mode: "before",
    text: [
      '    if ("tent_size_cuft" in body && (auth as any).profile?.role !== "technician") {',
      '      const raw = body.tent_size_cuft',
      '      const ts = raw === null || raw === undefined || raw === "" ? null : Number(raw)',
      '      if (ts !== null && (!Number.isFinite(ts) || ts < 0)) {',
      '        return NextResponse.json({ error: "Invalid tent size" }, { status: 400 })',
      '      }',
      '      updateData.tent_size_cuft = ts === null ? null : Math.round(ts)',
      '    }',
      '    if ("hold_reason" in body && (auth as any).profile?.role !== "technician") {',
      '      const hr = body.hold_reason === null || body.hold_reason === undefined ? "" : String(body.hold_reason).trim()',
      '      updateData.hold_reason = hr ? hr.slice(0, 500) : null',
      '    } else if (status !== undefined && status !== "on_hold") {',
      '      updateData.hold_reason = null',
      '    }',
      '    if ("sub_amount" in body && (auth as any).profile?.role !== "technician") {',
      '      const raw = body.sub_amount',
      '      const sa = raw === null || raw === undefined || raw === "" ? null : Number(raw)',
      '      if (sa !== null && (!Number.isFinite(sa) || sa < 0)) {',
      '        return NextResponse.json({ error: "Invalid sub contractor amount" }, { status: 400 })',
      '      }',
      '      updateData.sub_amount = sa',
      '    }',
      '',
    ].join("\n") },
])

edit("src/app/api/jobs/route.ts", "tent_size_cuft", [
  { find: "service_subtype: body.service_subtype || null,", mode: "after",
    text: '\n      tent_size_cuft: finalServiceTypes.includes("tenting_preparing_details") && Number(body.tent_size_cuft) > 0 ? Math.round(Number(body.tent_size_cuft)) : null,' },
])

// ---------------------------------------------------------------- 3) Nuevo trabajo
edit("src/app/(dashboard)/jobs/new/NewJobClient.tsx", "tent_size_cuft", [
  { find: 'office_notes: "", technician_id: "", amount_to_collect: "",', mode: "after", text: ' tent_size_cuft: "",' },
  { find: /^[ \t]*\{\/\* Real Estate subtype \*\/\}/m, mode: "before",
    text: [
      '          {selectedServices.includes("tenting_preparing_details") && (',
      '            <div className="bg-fuchsia-50 border border-fuchsia-200 rounded-xl p-4">',
      '              <label className={labelClass}>Tent Size (cubic feet)</label>',
      '              <div className="relative max-w-xs">',
      '                <input type="number" min="0" step="1" value={form.tent_size_cuft}',
      '                  onChange={e => set("tent_size_cuft", e.target.value)}',
      '                  className={inputClass + " pr-14"} placeholder="e.g. 18500" />',
      '                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">cu ft</span>',
      '              </div>',
      '            </div>',
      '          )}',
      '',
      '',
    ].join("\n") },
])

// ---------------------------------------------------------------- 4) Mis trabajos (tecnico)
edit("src/app/(dashboard)/my-jobs/page.tsx", "tent_size_cuft", [
  { find: "office_notes,amount_to_collect,amount_collected,customers(name,phone_primary)", mode: "replace",
    text: "office_notes,tent_size_cuft,hold_reason,amount_to_collect,amount_collected,customers(name,phone_primary)" },
])
edit("src/app/(dashboard)/my-jobs/MyJobsClient.tsx", "tent_size_cuft", [
  { find: /^[ \t]*customer_no_show: "bg-rose-100 text-rose-700",/m, mode: "after",
    text: '\n  on_hold: "bg-amber-100 text-amber-800",' },
  { find: /^[ \t]*<p className="text-sm text-slate-500">\{\(job\.service_types\?\.length[^\n]*\.join\(", "\)\}<\/p>[ \t]*$/m, mode: "after",
    text: '\n            {job.tent_size_cuft ? <p className="text-xs font-semibold text-fuchsia-700 mt-0.5">Tent size: {Number(job.tent_size_cuft).toLocaleString("en-US")} cu ft</p> : null}\n            {currentStatus === "on_hold" && job.hold_reason ? <p className="text-xs font-semibold text-amber-700 mt-0.5">On hold: {job.hold_reason}</p> : null}' },
])

// ---------------------------------------------------------------- 5) Listas, reportes, dashboard
edit("src/app/(dashboard)/jobs/page.tsx", "on_hold", [
  { find: /^[ \t]*needs_followup: "bg-orange-100 text-orange-700",/m, mode: "after",
    text: '\n  on_hold: "bg-amber-100 text-amber-700",' },
  { find: /^[ \t]*\{ value: "pending", label: "Pending" \},/m, mode: "after",
    text: '\n    { value: "on_hold", label: "On Hold" },' },
])
edit("src/app/(dashboard)/reports/page.tsx", "on_hold", [
  { find: /^[ \t]*customer_no_show: +"bg-rose-100 text-rose-700",/m, mode: "after",
    text: '\n  on_hold:          "bg-amber-100 text-amber-700",' },
  { find: /^[ \t]*<option value="rescheduled">Rescheduled<\/option>/m, mode: "after",
    text: '\n              <option value="on_hold">On Hold</option>' },
])
edit("src/app/(dashboard)/dashboard/page.tsx", "subOwed", [
  { find: /^[ \t]*in_progress:[ \t]+"bg-blue-100 text-blue-700",/m, mode: "after",
    text: '\n    on_hold:          "bg-amber-100 text-amber-700",' },
  { find: /^[ \t]*const dueMoney = [^\n]*$/m, mode: "after",
    text: [
      '',
      '  const { data: subJobs } = await supabase',
      '    .from("jobs")',
      '    .select("sub_amount")',
      '    .eq("status", "completed")',
      '    .gt("sub_amount", 0)',
      '    .is("sub_paid_at", null)',
      '    .limit(2000)',
      '  const subOwed = (subJobs || []).reduce((s: number, j: any) => s + (Number(j.sub_amount) || 0), 0)',
      '  const subCount = (subJobs || []).length',
    ].join("\n") },
  { find: /^[ \t]*<div className="bg-white rounded-xl border border-slate-200 shadow-sm">\n[ \t]*<div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">\n[ \t]*<div>\n[ \t]*<h2 className="font-semibold text-slate-800">Pending Payments<\/h2>/m, mode: "before",
    text: [
      '      <div className="bg-white rounded-xl border border-slate-200 shadow-sm mb-5">',
      '        <div className="px-5 py-4 flex items-center justify-between">',
      '          <div>',
      '            <h2 className="font-semibold text-slate-800">Sub Payables</h2>',
      '            <p className="text-xs text-slate-400 mt-0.5">Owed to sub contractors for completed jobs</p>',
      '          </div>',
      '          <div className="flex items-center gap-6">',
      '            <div className="text-right"><p className="text-xs text-slate-400">Owed</p><p className="text-xl font-bold text-amber-600">{dueMoney(subOwed)}</p></div>',
      '            <div className="text-right"><p className="text-xs text-slate-400">Jobs</p><p className="text-xl font-bold text-slate-900">{subCount}</p></div>',
      '            <Link href="/sub-payables" className="text-sm font-semibold text-blue-600 hover:underline">View all</Link>',
      '          </div>',
      '        </div>',
      '      </div>',
      '',
      '',
    ].join("\n") },
])

// ---------------------------------------------------------------- 6) Menu y tecnicos
edit("src/components/layout/Sidebar.tsx", "sub-payables", [
  { find: 'import { BarChart2 } from "lucide-react"', mode: "after", text: '\nimport { Wallet } from "lucide-react"' },
  { find: /^[ \t]*\{ href: "\/collections"[^\n]*\},/m, mode: "after",
    text: '\n  { href: "/sub-payables", label: "Sub Payables", icon: Wallet },' },
])
edit("src/app/(dashboard)/technicians/page.tsx", "SubToggle", [
  { find: 'import { UserCog } from "lucide-react"', mode: "after", text: '\nimport SubToggle from "./SubToggle"' },
  { find: '.select("id,color_hex,active,users(full_name,email,phone)")', mode: "replace",
    text: '.select("id,color_hex,active,is_subcontractor,users(full_name,email,phone)")' },
  { find: /^[ \t]*<p className="text-sm text-slate-500 truncate">\{user\?\.email\}<\/p>/m, mode: "after",
    text: '\n                    <SubToggle id={t.id} initial={!!t.is_subcontractor} />' },
])

// ---------------------------------------------------------------- 7) Archivos nuevos
for (const [rel, content] of Object.entries(NEW_FILES)) addNew(rel, content)

// ---------------------------------------------------------------- escribir (todo o nada)
if (warn.length) {
  console.log("NO SE CAMBIO NADA. Hay avisos:\n" + warn.map((w) => " ! " + w).join("\n"))
  console.log("\nMandame este texto completo y lo ajusto.")
  process.exit(2)
}
for (const p of pending) {
  if (p.raw) {
    const backup = path.join(os.tmpdir(), p.label.replace(/[^a-z0-9]+/gi, "_") + "." + stamp + ".bak")
    fs.writeFileSync(backup, p.raw)
  }
  fs.mkdirSync(path.dirname(p.file), { recursive: true })
  fs.writeFileSync(p.file, (p.hasBom ? "﻿" : "") + p.text.replace(/\n/g, p.eol), "utf8")
}
console.log(log.join("\n"))
console.log("\nListo (" + pending.length + " archivos). Respaldos en: " + os.tmpdir())
console.log("Ahora: npm run build")
