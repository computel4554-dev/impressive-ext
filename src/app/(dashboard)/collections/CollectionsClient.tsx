"use client"
import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Phone, MapPin, Search } from "lucide-react"

type Row = {
  id: string
  job_number: string
  customer_id: string | null
  customer_name: string
  phone: string
  address: string
  technician: string
  service: string
  serviced_at: string | null
  days: number
  amount: number
  note: string
}

type Bucket = "all" | "recent" | "mid" | "old"

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "zelle", label: "Zelle" },
  { value: "card", label: "Card" },
  { value: "transfer", label: "Bank transfer" },
  { value: "invoice", label: "Invoice paid" },
  { value: "escrow", label: "Escrow" },
  { value: "other", label: "Other" },
]

const BUCKET_LABEL: Record<Bucket, string> = {
  all: "All",
  recent: "0–7 days",
  mid: "8–30 days",
  old: "Overdue (30+ days)",
}

function bucketOf(days: number): Bucket {
  return days > 30 ? "old" : days > 7 ? "mid" : "recent"
}

function ageStyle(days: number) {
  if (days > 30) return "bg-red-100 text-red-700"
  if (days > 7) return "bg-amber-100 text-amber-700"
  return "bg-slate-100 text-slate-600"
}

function money(n: number) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function todayStr() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })
}

function shortDate(iso: string | null) {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" })
}

export default function CollectionsClient({ initialRows, userName }: { initialRows: Row[]; userName: string }) {
  const router = useRouter()
  const [rows, setRows] = useState<Row[]>(initialRows)
  const [bucket, setBucket] = useState<Bucket>("all")
  const [tech, setTech] = useState("")
  const [query, setQuery] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)
  const [mode, setMode] = useState<"pay" | "note">("pay")
  const [method, setMethod] = useState("")
  const [amountPaid, setAmountPaid] = useState("")
  const [paidDate, setPaidDate] = useState(todayStr())
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const techs = useMemo(
    () => Array.from(new Set(rows.map((r) => r.technician).filter(Boolean))).sort(),
    [rows]
  )

  const sums = useMemo(() => {
    const s = { all: 0, recent: 0, mid: 0, old: 0 }
    for (const r of rows) {
      s.all += r.amount
      s[bucketOf(r.days)] += r.amount
    }
    return s
  }, [rows])

  const q = query.trim().toLowerCase()
  const visible = rows.filter((r) => {
    if (bucket !== "all" && bucketOf(r.days) !== bucket) return false
    if (tech && r.technician !== tech) return false
    if (q && !(r.customer_name + " " + r.job_number + " " + r.address).toLowerCase().includes(q)) return false
    return true
  })
  const visibleTotal = visible.reduce((sum, r) => sum + r.amount, 0)

  function openPanel(row: Row, m: "pay" | "note") {
    setOpenId(row.id)
    setMode(m)
    setMethod("")
    setAmountPaid(String(row.amount))
    setPaidDate(todayStr())
    setText("")
    setError("")
  }

  function stamp() {
    const d = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" })
    const who = userName.split(" ")[0] || "Office"
    return "[" + d + " · " + who + "]"
  }

  function appendNote(existing: string, msg: string) {
    return (existing ? existing + "\n" : "") + stamp() + " " + msg
  }

  async function patch(id: string, body: any) {
    const res = await fetch("/api/jobs/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "Could not save")
  }

  async function submitPay(row: Row) {
    const amt = Number(amountPaid)
    if (!method) { setError("Choose how it was paid."); return }
    if (amountPaid === "" || !Number.isFinite(amt) || amt < 0) { setError("Enter the amount received."); return }
    if (!paidDate) { setError("Pick the payment date."); return }
    setBusy(true)
    setError("")
    try {
      const note = text.trim() ? appendNote(row.note, "Paid (" + method + "): " + text.trim()) : row.note
      await patch(row.id, {
        amount_collected: true,
        payment_method: method,
        amount_paid: amt,
        paid_at: new Date(paidDate + "T12:00:00").toISOString(),
        collection_note: note,
      })
      setRows((prev) => prev.filter((r) => r.id !== row.id))
      setOpenId(null)
      router.refresh()
    } catch (e: any) {
      setError(e.message || "Could not save")
    } finally {
      setBusy(false)
    }
  }

  async function submitNote(row: Row) {
    if (!text.trim()) { setError("Write a note first."); return }
    setBusy(true)
    setError("")
    try {
      const note = appendNote(row.note, text.trim())
      await patch(row.id, { collection_note: note })
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, note } : r)))
      setOpenId(null)
    } catch (e: any) {
      setError(e.message || "Could not save")
    } finally {
      setBusy(false)
    }
  }

  const inputClass = "w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"

  return (
    <div className="p-6 space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pending Payments</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Completed jobs with an amount to collect and no confirmed payment. Some may already be paid
          through another channel — use <span className="font-semibold">Mark paid</span> to record it.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{money(sums.all)}</p>
          <p className="text-xs text-slate-400 mt-1">Total to collect ({rows.length} jobs)</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-slate-700">{money(sums.recent)}</p>
          <p className="text-xs text-slate-400 mt-1">0–7 days</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{money(sums.mid)}</p>
          <p className="text-xs text-slate-400 mt-1">8–30 days</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-red-600">{money(sums.old)}</p>
          <p className="text-xs text-slate-400 mt-1">Overdue (30+ days)</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap gap-3 items-center">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(BUCKET_LABEL) as Bucket[]).map((b) => (
            <button key={b} type="button" onClick={() => setBucket(b)}
              className={"px-3 py-1.5 rounded-full text-xs font-semibold border transition-all " +
                (bucket === b ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-500 border-slate-200 hover:border-slate-300")}>
              {BUCKET_LABEL[b]}
            </button>
          ))}
        </div>
        <select value={tech} onChange={(e) => setTech(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
          <option value="">All technicians</option>
          {techs.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, job # or address..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
        </div>
      </div>

      <p className="text-xs text-slate-400">
        Showing {visible.length} of {rows.length} · {money(visibleTotal)} · oldest first
      </p>

      {visible.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm py-16 text-center text-slate-400">
          <p className="text-sm">{rows.length === 0 ? "Nothing to collect. All caught up." : "No jobs match these filters."}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-start gap-3">
                <span className={"shrink-0 px-2.5 py-1 rounded-full text-xs font-bold " + ageStyle(r.days)}>
                  {r.days}d
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {r.customer_id ? (
                      <Link href={"/customers/" + r.customer_id} className="font-bold text-slate-900 hover:text-blue-600">
                        {r.customer_name}
                      </Link>
                    ) : (
                      <span className="font-bold text-slate-900">{r.customer_name}</span>
                    )}
                    <Link href={"/jobs/" + r.id} className="font-mono text-xs text-blue-600 hover:underline">
                      {r.job_number}
                    </Link>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {r.service} · serviced {shortDate(r.serviced_at)}{r.technician ? " · " + r.technician : ""}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-slate-600">
                    {r.phone && (
                      <a href={"tel:" + r.phone} className="inline-flex items-center gap-1.5 text-blue-600 hover:underline">
                        <Phone className="h-3.5 w-3.5" />{r.phone}
                      </a>
                    )}
                    {r.address && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />{r.address}
                      </span>
                    )}
                  </div>
                </div>
                <p className="shrink-0 text-lg font-bold text-amber-600">{money(r.amount)}</p>
              </div>

              {r.note && (
                <div className="mt-3 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  {r.note}
                </div>
              )}

              {openId === r.id ? (
                <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-3">
                  {mode === "pay" ? (
                    <>
                      <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">How was it paid?</p>
                      <div className="flex flex-wrap gap-1.5">
                        {METHODS.map((m) => (
                          <button key={m.value} type="button" onClick={() => setMethod(m.value)}
                            className={"px-3 py-1.5 rounded-full text-xs font-semibold border " +
                              (method === m.value ? "bg-green-600 text-white border-green-600" : "bg-white text-slate-600 border-slate-200")}>
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3 max-w-sm">
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">Amount received ($)</label>
                          <input type="number" step="0.01" min="0" value={amountPaid}
                            onChange={(e) => setAmountPaid(e.target.value)} className={inputClass} />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">Date</label>
                          <input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} className={inputClass} />
                        </div>
                      </div>
                      <input type="text" value={text} onChange={(e) => setText(e.target.value)}
                        placeholder="Note (optional): check #, who paid, etc." className={inputClass} />
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">Follow-up note</p>
                      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2}
                        placeholder="e.g. Called, will pay Friday" className={inputClass + " resize-none"} />
                    </>
                  )}
                  {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setOpenId(null)} disabled={busy}
                      className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 bg-white">
                      Cancel
                    </button>
                    <button type="button" disabled={busy}
                      onClick={() => (mode === "pay" ? submitPay(r) : submitNote(r))}
                      className="px-4 py-2 rounded-lg text-xs font-bold text-white"
                      style={{ background: mode === "pay" ? "#16a34a" : "#1A56E8", opacity: busy ? 0.6 : 1 }}>
                      {busy ? "Saving..." : mode === "pay" ? "Confirm paid" : "Save note"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => openPanel(r, "pay")}
                    className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-green-600 hover:bg-green-700">
                    Mark paid
                  </button>
                  <button type="button" onClick={() => openPanel(r, "note")}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 bg-white hover:border-slate-300">
                    Add note
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}