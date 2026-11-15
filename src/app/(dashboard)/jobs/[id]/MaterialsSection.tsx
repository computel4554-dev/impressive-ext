"use client"
import { useState, useEffect } from "react"
import { FlaskConical } from "lucide-react"

const CHEMICALS = [
  "Gentrol IGR",
  "Premise Foam",
  "Termidor Foam",
  "Premise 2",
  "Termidor SC",
  "Suspend Polyzone",
  "Wasp Freeze",
  "Exciter",
  "Temprid FX",
  "Fastcap",
  "Takedown Soft Bait",
  "Flatline",
  "Alpine WSG",
  "Shockwave",
  "Advion Gel",
  "Snap Traps",
  "Blue Traps",
]

// Se guarda como una fila normal en job_materials para no tocar la base de datos
export const NO_MATERIALS = "No material used"

interface Material {
  chemical: string
  checked: boolean
  amount: string
}

export function MaterialsSection({
  jobId,
  onStatusChange,
}: {
  jobId: string
  onStatusChange?: (hasMaterials: boolean) => void
}) {
  const [materials, setMaterials] = useState<Material[]>(
    CHEMICALS.map(c => ({ chemical: c, checked: false, amount: "" }))
  )
  const [other, setOther] = useState({ checked: false, name: "", amount: "" })
  const [noneUsed, setNoneUsed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/job-materials?job_id=" + jobId)
        const data = await res.json()
        const rows = data.materials || []

        if (rows.some((m: any) => m.chemical === NO_MATERIALS)) {
          setNoneUsed(true)
        } else {
          setMaterials(CHEMICALS.map(c => {
            const found = rows.find((m: any) => m.chemical === c)
            return { chemical: c, checked: !!found, amount: found?.amount || "" }
          }))
          const otherFound = rows.find((m: any) => !CHEMICALS.includes(m.chemical) && m.chemical !== NO_MATERIALS)
          if (otherFound) {
            setOther({ checked: true, name: otherFound.chemical, amount: otherFound.amount || "" })
          }
        }
        onStatusChange?.(rows.length > 0)
      } catch {
        onStatusChange?.(false)
      } finally {
        setLoading(false)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId])

  function toggleMaterial(index: number) {
    setError("")
    setMaterials(prev => prev.map((m, i) =>
      i === index ? { ...m, checked: !m.checked } : m
    ))
  }

  function setAmount(index: number, amount: string) {
    setMaterials(prev => prev.map((m, i) =>
      i === index ? { ...m, amount } : m
    ))
  }

  function toggleNone() {
    setError("")
    const next = !noneUsed
    setNoneUsed(next)
    if (next) {
      setMaterials(prev => prev.map(m => ({ ...m, checked: false, amount: "" })))
      setOther({ checked: false, name: "", amount: "" })
    }
  }

  const checkedCount = materials.filter(m => m.checked).length + (other.checked && other.name ? 1 : 0)

  async function handleSave() {
    if (!noneUsed && checkedCount === 0) {
      setError("Select the materials used, or check \"No material used\".")
      return
    }
    setSaving(true)
    setError("")
    try {
      const allMaterials = noneUsed
        ? [{ chemical: NO_MATERIALS, checked: true, amount: "" }]
        : [
            ...materials,
            ...(other.checked && other.name ? [{ chemical: other.name, checked: true, amount: other.amount }] : []),
          ]

      const res = await fetch("/api/job-materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId, materials: allMaterials }),
      })
      if (!res.ok) throw new Error("Failed")

      onStatusChange?.(true)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setError("Could not save materials. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return null

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-slate-400" />
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">
            Materials Used
          </h2>
          {checkedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
              {checkedCount} selected
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {/* No material used */}
        <div className={"flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all " +
          (noneUsed ? "bg-green-50 border-green-200" : "bg-slate-50 border-slate-200")}>
          <button type="button" onClick={toggleNone}
            className={"w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors " +
              (noneUsed ? "bg-green-600 border-green-600" : "bg-white border-slate-300")}>
            {noneUsed && <span className="text-white text-xs font-bold">✓</span>}
          </button>
          <span className={"text-sm font-semibold flex-1 " + (noneUsed ? "text-green-800" : "text-slate-600")}>
            No material used
          </span>
        </div>

        {!noneUsed && materials.map((m, i) => (
          <div key={m.chemical}
            className={"flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all " +
              (m.checked ? "bg-blue-50 border-blue-200" : "bg-slate-50 border-slate-200")}>
            <button type="button" onClick={() => toggleMaterial(i)}
              className={"w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors " +
                (m.checked ? "bg-blue-600 border-blue-600" : "bg-white border-slate-300")}>
              {m.checked && <span className="text-white text-xs font-bold">✓</span>}
            </button>
            <span className={"text-sm font-semibold flex-1 " + (m.checked ? "text-blue-800" : "text-slate-600")}>
              {m.chemical}
            </span>
            {m.checked && (
              <input
                type="text"
                value={m.amount}
                onChange={e => setAmount(i, e.target.value)}
                placeholder={/traps/i.test(m.chemical) ? "Qty" : "Amount (oz/ml)"}
                className="w-28 px-2 py-1 rounded-lg border border-blue-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
            )}
          </div>
        ))}

        {/* Other */}
        {!noneUsed && (
          <div className={"flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all " +
            (other.checked ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-200")}>
            <button type="button" onClick={() => { setError(""); setOther(prev => ({ ...prev, checked: !prev.checked })) }}
              className={"w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors " +
                (other.checked ? "bg-amber-500 border-amber-500" : "bg-white border-slate-300")}>
              {other.checked && <span className="text-white text-xs font-bold">✓</span>}
            </button>
            <span className={"text-sm font-semibold flex-1 " + (other.checked ? "text-amber-800" : "text-slate-600")}>
              Other
            </span>
            {other.checked && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={other.name}
                  onChange={e => setOther(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Chemical name"
                  className="w-32 px-2 py-1 rounded-lg border border-amber-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
                <input
                  type="text"
                  value={other.amount}
                  onChange={e => setOther(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="Amount"
                  className="w-24 px-2 py-1 rounded-lg border border-amber-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

      <button onClick={handleSave} disabled={saving}
        className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-all"
        style={{ background: saved ? "#16a34a" : "#1A56E8", opacity: saving ? 0.7 : 1 }}>
        {saving ? "Saving..." : saved ? "✓ Materials Saved!" : "Save Materials"}
      </button>
    </div>
  )
}