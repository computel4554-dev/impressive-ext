// Precio que se le debe al subcontratista por una fumigacion.
// Se mide en miles de pies cubicos (M), redondeado hacia arriba.
// Hasta 25 M se cobra el minimo de $900 (25 M x $36). Arriba de 25 M, todo a $35 por M.
export const FUMIGATION_MIN_M = 25
export const FUMIGATION_MIN_CHARGE = 900
export const FUMIGATION_RATE_OVER_MIN = 35

export function fumigationCost(cubicFeet: number) {
  const m = Math.max(1, Math.ceil(cubicFeet / 1000))
  if (m <= FUMIGATION_MIN_M) {
    return {
      m,
      amount: FUMIGATION_MIN_CHARGE,
      label: m < FUMIGATION_MIN_M ? m + " M, minimum charge" : m + " M x $36",
    }
  }
  return { m, amount: m * FUMIGATION_RATE_OVER_MIN, label: m + " M x $" + FUMIGATION_RATE_OVER_MIN }
}

// Horario fijo de fumigacion. Siempre termina a las 12:00 PM (se restablecen gas y servicios).
// Lunes a jueves: 9:30 AM, 2.5 horas. Viernes y sabado: 8:30 AM, 3.5 horas. Domingo no se trabaja.
export function fumigationSlot(dateStr: string): { time: string; duration: string } | null {
  if (!dateStr) return null
  const dow = new Date(dateStr + "T12:00:00Z").getUTCDay()
  if (dow >= 1 && dow <= 4) return { time: "09:30", duration: "150" }
  if (dow === 5 || dow === 6) return { time: "08:30", duration: "210" }
  return null
}
