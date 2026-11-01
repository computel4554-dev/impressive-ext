"use client"
import { useMemo, useState } from "react"
import Link from "next/link"

type Row = {
  id: string
  job_number: string
  customer: string
  address: string
  service: string
  serviced_at: string | null
  status: string
  sub_id: string
  sub_name: string
  job_total: number
  sub_amount: number | null
  paid_at: string | null
  paid_note: string
}

const METHODS = ["Zelle", "Check", "Cash", "Transfer", "Other"]

function money(n: number) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtDate(iso: string | null) {
  if (!iso) return "-"
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" })
}
function todayLA() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })
}

export default function SubPayablesClient({ initialRows }: { initialRows: Row[] }) {
  const [rows, setRows] = useState<Row[]>(initialRows)
  const [tab, setTab] = useState<"owed" | "paid">("owed")
  const [subFilter, setSubFilter] = useState("")
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [payOpen, setPayOpen] = useState(false)
  const [payDate, setPayDate] = useState(todayLA())
  const [payMethod, setPayMethod] = useState("Zelle")
  const [payNote, setPayNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const subs = useMemo(() => {
    const m = new Map<string, string>()
    rows.forEach(r => m.set(r.sub_id, r.sub_name))
    return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1]))
  }, [rows])

  const inScope = rows.filter(r => !subFilter || r.sub_id === subFilter)
  const owed = inScope.filter(r => !r.paid_at)
  const paid = inScope.filter(r => !!r.paid_at)
  const owedWithAmount = owed.filter(r => (r.sub_amount || 0) > 0)
  const missing = owed.filter(r => !r.sub_amount)
  const totalOwed = owedWithAmount.reduce((s, r) => s + (r.sub_amount || 0), 0)
  const cutoff = Date.now() - 30 * 86400000
  const paidLast30 = paid
    .filter(r => r.paid_at && new Date(r.paid_at).getTime() >= cutoff)
    .reduce((s, r) => s + (r.sub_amount || 0), 0)

  const visible = tab === "owed" ? owed : paid
  const groups = useMemo(() => {
    const g = new Map<string, { name: string; rows: Row[] }>()
    visible.forEach(r => {
      if (!g.has(r.sub_id)) g.set(r.sub_id, { name: r.sub_name, rows: [] })
      g.get(r.sub_id)!.rows.push(r)
    })
    return Array.from(g.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [visible])

  const selectedIds = owedWithAmount.filter(r => selected[r.id]).map(r => r.id)
  const selectedTotal = owedWithAmount.filter(r => selected[r.id]).reduce((s, r) => s + (r.sub_amount || 0), 0)

  function toggle(id: string) {
    setSelected(prev => ({ ...prev, [id]: !prev[id] }))
  }
  function selectAllFor(list: Row[]) {
    const payable = list.filter(r => (r.sub_amount || 0) > 0)
    const allOn = payable.length > 0 && payable.every(r => selected[r.id])
    setSelected(prev => {
      const next = { ...prev }
      payable.forEach(r => { next[r.id] = !allOn })
      return next
    })
  }

  async function saveAmount(row: Row) {
    const raw = drafts[row.id]
    if (raw === undefined) return
    const val = raw.trim() === "" ? null : Number(raw)
    if (val !== null && (!Number.isFinite(val) || val < 0)) { setError("Invalid amount"); return }
    if (val === row.sub_amount) { setDrafts(p => { const n = { ...p }; delete n[row.id]; return n }); return }
    setError("")
    try {
      const res = await fetch("/api/jobs/" + row.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub_amount: val }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Could not save")
      setRows(prev => prev.map(r => (r.id === row.id ? { ...r, sub_amount: val } : r)))
      setDrafts(p => { const n = { ...p }; delete n[row.id]; return n })
    } catch (e: any) {
      setError(e.message)
    }
  }

  async function markPaid() {
    if (selectedIds.length === 0) return
    setBusy(true)
    setError("")
    try {
      const res = await fetch("/api/sub-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_ids: selectedIds, paid: true, paid_at: payDate, method: payMethod, note: payNote }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Could not save")
      const done = new Set<string>(data.paid_ids || [])
      setRows(prev => prev.map(r => (done.has(r.id) ? { ...r, paid_at: data.paid_at, paid_note: data.note || "" } : r)))
      setSelected({})
      setPayOpen(false)
      setPayNote("")
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function undo(row: Row) {
    setBusy(true)
    setError("")
    try {
      const res = await fetch("/api/sub-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_ids: [row.id], paid: false }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Could not save")
      setRows(prev => prev.map(r => (r.id === row.id ? { ...r, paid_at: null, paid_note: "" } : r)))
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const card = "bg-white rounded-xl border border-slate-200 shadow-sm"

  return (
    <div className="p-6 space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Sub Payables</h1>
        <p className="text-sm text-slate-500 mt-0.5">What you owe sub contractors for jobs already done (completed, or past their date)</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={card + " p-4"}>
          <p className="text-xs text-slate-400">Total owed</p>
          <p className="text-2xl font-bold text-amber-600">{money(totalOwed)}</p>
        </div>
        <div className={card + " p-4"}>
          <p className="text-xs text-slate-400">Jobs to pay</p>
          <p className="text-2xl font-bold text-slate-900">{owedWithAmount.length}</p>
        </div>
        <div className={card + " p-4"}>
          <p className="text-xs text-slate-400">Missing amount</p>
          <p className={"text-2xl font-bold " + (missing.length > 0 ? "text-red-600" : "text-slate-900")}>{missing.length}</p>
        </div>
        <div className={card + " p-4"}>
          <p className="text-xs text-slate-400">Paid, last 30 days</p>
          <p className="text-2xl font-bold text-green-600">{money(paidLast30)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          {(["owed", "paid"] as const).map(t => (
            <button key={t} type="button" onClick={() => setTab(t)}
              className={"px-4 py-1.5 rounded-md text-sm font-semibold " + (tab === t ? "bg-blue-600 text-white" : "text-slate-500")}>
              {t === "owed" ? "Owed" : "Paid"}
            </button>
          ))}
        </div>
        <select value={subFilter} onChange={e => setSubFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
          <option value="">All sub contractors</option>
          {subs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        {subs.length === 0 && (
          <Link href="/technicians" className="text-sm text-blue-600 hover:underline">
            No sub contractors yet. Mark them in Technicians
          </Link>
        )}
      </div>

      {error && <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

      {tab === "owed" && selectedIds.length > 0 && (
        <div className={card + " p-4 border-blue-200 bg-blue-50"}>
          {!payOpen ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm font-semibold text-slate-800">
                {selectedIds.length} job{selectedIds.length !== 1 ? "s" : ""} selected - {money(selectedTotal)}
              </p>
              <button type="button" onClick={() => setPayOpen(true)}
                className="ml-auto px-4 py-2 rounded-lg text-sm font-semibold text-white bg-blue-600">
                Mark paid
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-800">Pay {money(selectedTotal)} for {selectedIds.length} job{selectedIds.length !== 1 ? "s" : ""}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white" />
                <select value={payMethod} onChange={e => setPayMethod(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
                  {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <input type="text" value={payNote} onChange={e => setPayNote(e.target.value)} placeholder="Note (check #, Zelle ref...)"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={markPaid} disabled={busy}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-green-600 disabled:opacity-60">
                  {busy ? "Saving..." : "Confirm payment"}
                </button>
                <button type="button" onClick={() => setPayOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 bg-white border border-slate-200">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {groups.length === 0 ? (
        <div className={card + " py-12 text-center text-sm text-slate-400"}>
          {tab === "owed" ? "Nothing owed. All caught up." : "No payments recorded yet."}
        </div>
      ) : (
        groups.map(g => {
          const gOwed = g.rows.filter(r => (r.sub_amount || 0) > 0).reduce((s, r) => s + (r.sub_amount || 0), 0)
          return (
            <div key={g.name} className={card + " overflow-hidden"}>
              <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
                <h2 className="font-bold text-slate-800">{g.name}</h2>
                <span className="text-xs text-slate-400">{g.rows.length} job{g.rows.length !== 1 ? "s" : ""}</span>
                <span className="ml-auto text-sm font-bold text-slate-800">{money(gOwed)}</span>
                {tab === "owed" && (
                  <button type="button" onClick={() => selectAllFor(g.rows)}
                    className="text-xs font-semibold text-blue-600 hover:underline">
                    Select all
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-50">
                {g.rows.map(r => (
                  <div key={r.id} className="px-5 py-3 flex flex-wrap items-center gap-3">
                    {tab === "owed" && (
                      <input type="checkbox" checked={!!selected[r.id]} disabled={!(r.sub_amount && r.sub_amount > 0)}
                        onChange={() => toggle(r.id)} className="h-4 w-4" />
                    )}
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-sm font-semibold text-slate-800 truncate">{r.customer}</p>
                      <p className="text-xs text-slate-400 truncate">
                        <Link href={"/jobs/" + r.id} className="hover:underline">{r.job_number}</Link>
                        {" - "}{fmtDate(r.serviced_at)}{" - "}{r.service}
                        {r.status !== "completed" && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold uppercase">{r.status.replace(/_/g, " ")}</span>
                        )}
                      </p>
                      {r.address && <p className="text-xs text-slate-400 truncate">{r.address}</p>}
                    </div>
                    {r.job_total > 0 && (
                      <span className="text-xs text-slate-400" title="Amount the customer owes for this job">Job {money(r.job_total)}</span>
                    )}
                    {tab === "owed" ? (
                      <div className="relative w-32">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                        <input type="number" step="0.01" min="0" placeholder="Set amount"
                          value={drafts[r.id] !== undefined ? drafts[r.id] : (r.sub_amount ?? "")}
                          onChange={e => setDrafts(p => ({ ...p, [r.id]: e.target.value }))}
                          onBlur={() => saveAmount(r)}
                          className={"w-full pl-6 pr-2 py-1.5 rounded-lg border text-sm bg-white " + (r.sub_amount ? "border-slate-200" : "border-red-300")} />
                      </div>
                    ) : (
                      <div className="text-right">
                        <p className="text-sm font-bold text-green-700">{money(r.sub_amount || 0)}</p>
                        <p className="text-xs text-slate-400">{fmtDate(r.paid_at)}{r.paid_note ? " - " + r.paid_note : ""}</p>
                      </div>
                    )}
                    {tab === "paid" && (
                      <button type="button" onClick={() => undo(r)} disabled={busy}
                        className="text-xs font-semibold text-slate-400 hover:text-red-600">
                        Undo
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}
