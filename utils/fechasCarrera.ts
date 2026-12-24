// Con qué plan y desde qué lunes se llega a cada carrera. Un plan acaba la semana
// de la prueba, así que el de 12 semanas empieza doce lunes antes.
// Fechas de hyrox.com, comprobadas el 24-12-2026.
const CARRERAS = [
  { nombre: 'HYROX Madrid', cuando: 'del 17 al 21 de marzo', ultimoDia: '2027-03-21' },
  { nombre: 'HYROX Málaga', cuando: 'del 15 al 18 de abril', ultimoDia: '2027-04-18' },
]

const DIA = 86_400_000
const dia = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

export type Semanas = 8 | 12
export type FechaCarrera = {
  nombre: string
  cuando: string
  /** Plan más largo con el que aún se llega; null si ya no cabe ninguno. */
  semanas: Semanas | null
  /** «esta semana» o «el 25 de enero». */
  empieza: string | null
}

function hoyEnMadrid(ahora: Date): number {
  return dia(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(ahora))
}

export function fechasCarrera(ahora = new Date()): FechaCarrera[] {
  const hoy = hoyEnMadrid(ahora)
  return CARRERAS.filter((c) => dia(c.ultimoDia) >= hoy).map((c) => {
    for (const semanas of [12, 8] as const) {
      const lunes = dia(c.ultimoDia) - (semanas * 7 - 1) * DIA
      if (hoy < lunes + 7 * DIA) {
        const fecha = new Intl.DateTimeFormat('es-ES', {
          day: 'numeric',
          month: 'long',
          timeZone: 'UTC',
        }).format(lunes)
        return {
          nombre: c.nombre,
          cuando: c.cuando,
          semanas,
          empieza: hoy >= lunes ? 'esta semana' : `el ${fecha}`,
        }
      }
    }
    return { nombre: c.nombre, cuando: c.cuando, semanas: null, empieza: null }
  })
}

/** El plan que se ofrece primero: el de 12 mientras dé tiempo para alguna carrera. */
export function planRecomendado(fechas: FechaCarrera[]): Semanas {
  if (fechas.some((f) => f.semanas === 12)) return 12
  return fechas.some((f) => f.semanas === 8) ? 8 : 12
}
