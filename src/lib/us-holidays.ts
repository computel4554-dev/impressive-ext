// Feriados federales de USA, calculados en codigo (sin servicios externos).
type Holiday = { date: string; name: string }

function pad(n: number) { return String(n).padStart(2, "0") }
function ymd(y: number, m0: number, d: number) { return y + "-" + pad(m0 + 1) + "-" + pad(d) }

// n-esimo dia de la semana del mes (weekday 0=domingo). n = -1 para el ultimo.
function nthWeekday(year: number, m0: number, weekday: number, n: number) {
  if (n > 0) {
    const first = new Date(Date.UTC(year, m0, 1)).getUTCDay()
    return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7
  }
  const lastDay = new Date(Date.UTC(year, m0 + 1, 0)).getUTCDate()
  const lastDow = new Date(Date.UTC(year, m0 + 1, 0)).getUTCDay()
  return lastDay - ((lastDow - weekday + 7) % 7)
}

function holidaysOfYear(year: number): Holiday[] {
  const list: Holiday[] = []
  const fixed: [number, number, string][] = [
    [0, 1, "New Year's Day"],
    [5, 19, "Juneteenth"],
    [6, 4, "Independence Day"],
    [10, 11, "Veterans Day"],
    [11, 25, "Christmas Day"],
  ]
  for (const [m0, d, name] of fixed) {
    list.push({ date: ymd(year, m0, d), name })
    const dow = new Date(Date.UTC(year, m0, d)).getUTCDay()
    if (dow === 6) { const o = new Date(Date.UTC(year, m0, d - 1)); list.push({ date: ymd(o.getUTCFullYear(), o.getUTCMonth(), o.getUTCDate()), name: name + " (observed)" }) }
    if (dow === 0) { const o = new Date(Date.UTC(year, m0, d + 1)); list.push({ date: ymd(o.getUTCFullYear(), o.getUTCMonth(), o.getUTCDate()), name: name + " (observed)" }) }
  }
  list.push({ date: ymd(year, 0, nthWeekday(year, 0, 1, 3)), name: "Martin Luther King Jr. Day" })
  list.push({ date: ymd(year, 1, nthWeekday(year, 1, 1, 3)), name: "Presidents' Day" })
  list.push({ date: ymd(year, 4, nthWeekday(year, 4, 1, -1)), name: "Memorial Day" })
  list.push({ date: ymd(year, 8, nthWeekday(year, 8, 1, 1)), name: "Labor Day" })
  list.push({ date: ymd(year, 9, nthWeekday(year, 9, 1, 2)), name: "Columbus Day" })
  list.push({ date: ymd(year, 10, nthWeekday(year, 10, 4, 4)), name: "Thanksgiving" })
  return list
}

const cache = new Map<number, Map<string, string>>()

function mapForYear(year: number) {
  let m = cache.get(year)
  if (!m) {
    m = new Map()
    // El feriado observado de Ano Nuevo puede caer el 31 de diciembre del ano anterior
    for (const y of [year - 1, year, year + 1]) {
      for (const h of holidaysOfYear(y)) if (h.date.startsWith(String(year))) m.set(h.date, h.name)
    }
    cache.set(year, m)
  }
  return m
}

// dateStr: "YYYY-MM-DD" (fecha de California). Devuelve el nombre del feriado o null.
export function holidayName(dateStr: string): string | null {
  const year = parseInt(dateStr.slice(0, 4))
  if (!year) return null
  return mapForYear(year).get(dateStr) || null
}
