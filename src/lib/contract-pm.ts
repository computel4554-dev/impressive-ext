// PATCH:contract-pm-v1
// Under Contract PM (apartamentos): una visita al mes, siempre el 2do miercoles (hora del Pacifico).
import { laParts, laToDate, secondWednesday } from "@/lib/la-time"

export const CONTRACT_PM = "under_contract_pm"
export const CONTRACT_PM_MONTHS_AHEAD = 12

type ContractBase = {
  customer_id?: string | null
  property_id?: string | null
  technician_id?: string | null
  estimated_duration_min?: number | null
}

const monthKey = (y: number, m: number) => y * 12 + m

// Crea las visitas que falten en los proximos N meses despues del mes de `from`,
// el 2do miercoles a la misma hora (Pacifico) que `from`.
// Nunca duplica: si la propiedad ya tiene un Under Contract PM no cancelado en ese mes, lo salta.
export async function ensureContractPmSchedule(
  supabase: any,
  base: ContractBase,
  from: Date,
  monthsAhead: number = CONTRACT_PM_MONTHS_AHEAD
): Promise<number> {
  try {
    if (!base.customer_id || isNaN(from.getTime())) return 0
    const p = laParts(from)
    const rangeStart = laToDate(p.year, p.month + 1, 1, 0, 0)
    const rangeEnd = laToDate(p.year, p.month + monthsAhead + 1, 1, 0, 0)

    let q = supabase
      .from("jobs")
      .select("scheduled_at")
      .or(`service_type.eq.${CONTRACT_PM},service_types.cs.{${CONTRACT_PM}}`)
      .neq("status", "cancelled")
      .gte("scheduled_at", rangeStart.toISOString())
      .lt("scheduled_at", rangeEnd.toISOString())
    q = base.property_id
      ? q.eq("property_id", base.property_id)
      : q.eq("customer_id", base.customer_id).is("property_id", null)

    const { data: existing, error: qErr } = await q
    if (qErr) {
      console.error("Contract PM lookup error:", qErr.message)
      return 0
    }

    const taken = new Set<number>()
    for (const row of (existing || []) as { scheduled_at: string | null }[]) {
      if (!row.scheduled_at) continue
      const e = laParts(new Date(row.scheduled_at))
      taken.add(monthKey(e.year, e.month))
    }

    const rows: any[] = []
    for (let k = 1; k <= monthsAhead; k++) {
      const first = new Date(Date.UTC(p.year, p.month + k, 1))
      const y = first.getUTCFullYear()
      const m = first.getUTCMonth()
      if (taken.has(monthKey(y, m))) continue
      const when = laToDate(y, m, secondWednesday(y, m), p.hour, p.minute)
      rows.push({
        customer_id: base.customer_id,
        property_id: base.property_id || null,
        service_type: CONTRACT_PM,
        service_types: [CONTRACT_PM],
        status: "scheduled",
        priority: "normal",
        scheduled_at: when.toISOString(),
        estimated_duration_min: base.estimated_duration_min || 60,
        office_notes: "Under Contract PM - monthly visit (2nd Wednesday), auto-scheduled.",
        technician_id: base.technician_id || null,
      })
    }
    if (rows.length === 0) return 0

    const { error } = await supabase.from("jobs").insert(rows)
    if (error) {
      console.error("Contract PM insert error:", error.message)
      return 0
    }
    return rows.length
  } catch (err) {
    console.error("Contract PM schedule error:", err)
    return 0
  }
}
