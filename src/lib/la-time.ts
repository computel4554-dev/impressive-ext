const TZ = "America/Los_Angeles"

const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})

// Fecha/hora del Pacifico de un instante. month es 0-11.
export function laParts(d: Date) {
  const parts = fmt.formatToParts(d)
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)!.value, 10)
  return { year: get("year"), month: get("month") - 1, day: get("day"), hour: get("hour"), minute: get("minute") }
}

// Convierte una fecha/hora del Pacifico (month 0-11) a un instante real. Acepta dias fuera de rango.
export function laToDate(y: number, m: number, d: number, hh: number, mm: number): Date {
  const guess = Date.UTC(y, m, d, hh, mm)
  const p = laParts(new Date(guess))
  const asLA = Date.UTC(p.year, p.month, p.day, p.hour, p.minute)
  return new Date(guess - (asLA - guess))
}

// base + N dias, a la hora indicada (hora del Pacifico)
export function addDaysLA(base: Date, days: number, hh: number, mm: number): Date {
  const p = laParts(base)
  return laToDate(p.year, p.month, p.day + days, hh, mm)
}

// Dia del mes del segundo miercoles. month 0-11.
export function secondWednesday(year: number, month: number): number {
  const dow = new Date(Date.UTC(year, month, 1)).getUTCDay()
  return 1 + ((3 - dow + 7) % 7) + 7
}