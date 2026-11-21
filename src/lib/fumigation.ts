// PATCH:fumigation-rules-v3
// Precio que se le debe al subcontratista por una fumigacion.
// Se mide en miles de pies cubicos (M), redondeado hacia arriba, a $36 por M.
// Hasta 25 M se paga el minimo de $900 (25 M x $36). Arriba de 25 M, M x $36.
// A todo trabajo se le suma el cargo de gobierno de $8.
// Tent size: la oficina lo escribe en M (30 = 30,000 pies cubicos). Si el numero es 1000 o mas, se toma como pies cubicos.
export const FUMIGATION_MIN_M = 25
export const FUMIGATION_RATE = 36
export const FUMIGATION_MIN_CHARGE = FUMIGATION_MIN_M * FUMIGATION_RATE
export const FUMIGATION_RATE_OVER_MIN = FUMIGATION_RATE
export const FUMIGATION_GOV_FEE = 8

export function tentSizeToM(size: number) {
  if (!(size > 0)) return 0
  return Math.ceil(size < 1000 ? size : size / 1000)
}

export function fumigationCost(tentSize: number) {
  const m = Math.max(1, tentSizeToM(tentSize))
  const base = m <= FUMIGATION_MIN_M ? FUMIGATION_MIN_CHARGE : m * FUMIGATION_RATE
  const baseLabel = m < FUMIGATION_MIN_M
    ? m + " M, minimum $" + FUMIGATION_MIN_CHARGE
    : m + " M x $" + FUMIGATION_RATE
  return {
    m,
    base,
    govFee: FUMIGATION_GOV_FEE,
    amount: base + FUMIGATION_GOV_FEE,
    label: baseLabel + " + $" + FUMIGATION_GOV_FEE + " gov fee",
  }
}

// Horario fijo de fumigacion. Siempre se entrega a las 12:00 PM (se restablecen gas y servicios).
// Lunes a jueves: 9:30 AM, 2.5 dias. Viernes, sabado y domingo: 8:30 AM, 3.5 dias.
// Duracion en minutos con la convencion de la app (1 dia = 480 min).
export const FUMIGATION_DURATION_MON_THU = "1200"
export const FUMIGATION_DURATION_FRI_SUN = "1680"

export function fumigationSlot(dateStr: string): { time: string; duration: string } | null {
  if (!dateStr) return null
  const dow = new Date(dateStr + "T12:00:00Z").getUTCDay()
  if (Number.isNaN(dow)) return null
  if (dow >= 1 && dow <= 4) return { time: "09:30", duration: FUMIGATION_DURATION_MON_THU }
  return { time: "08:30", duration: FUMIGATION_DURATION_FRI_SUN }
}
