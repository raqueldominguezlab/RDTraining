// Cuántas semanas dura un plan y qué día se acaba si se empieza ya. Es lo que
// ayuda a elegir entre uno y otro: el tiempo que queda hasta la carrera.

/** «hyrox-12-semanas» → 12. null si el producto no es un plan por semanas. */
export function semanasDe(slug: string): number | null {
  const encontrado = slug.match(/(\d{1,2})-semanas/)
  return encontrado ? Number(encontrado[1]) : null
}

/** El día de hoy en España: «2026-12-25». */
export const hoyEnEspana = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())

/** Se empieza en lunes (hoy, si lo es) y se acaba el domingo de la última semana. */
export function fechasDelPlan(hoy: string, semanas: number) {
  const inicio = new Date(`${hoy}T12:00:00Z`)
  inicio.setUTCDate(inicio.getUTCDate() + ((8 - inicio.getUTCDay()) % 7))
  const fin = new Date(inicio)
  fin.setUTCDate(fin.getUTCDate() + semanas * 7 - 1)
  return { inicio, fin }
}
