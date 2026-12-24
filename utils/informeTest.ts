// Informe de quien hizo el test HYROX Performance Score. Lo calcula y lo guarda el
// proyecto del test (hyrox-score); la tienda solo lo pide para pintar /tu-plan.
export type Informe = {
  nombre: string
  puntuacion: number
  puntuacionEnviada: number | null
  nivel: string
  partes: { nombre: string; valor: number; max: number }[]
  frenos: { clave: string; titulo: string; texto: string }[]
  noSabe: boolean
  semana: string
  pocosDias: boolean
  cuatroDias: boolean
}

// Las versiones de prueba de la tienda hablan con la versión de prueba del test.
const API =
  process.env.INFORMES_URL ??
  (process.env.VERCEL_ENV === 'preview'
    ? 'https://hyrox-score-git-correos-fin-de-ano-raquel-dominguez.vercel.app/api/informe'
    : 'https://hyrox-score.vercel.app/api/informe')

export const esFicha = (ficha: string) => ficha === 'ejemplo' || /^[0-9a-f]{20}$/.test(ficha)

/** null = no existe. Lanza si el servicio no responde. */
export async function pedirInforme(ficha: string): Promise<Informe | null> {
  if (!esFicha(ficha)) return null
  const r = await fetch(`${API}/${ficha}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`El informe ha respondido ${r.status}`)
  return r.json()
}

export async function guardarAviso(ficha: string): Promise<boolean> {
  if (!esFicha(ficha)) return false
  try {
    const r = await fetch(`${API}/${ficha}`, {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    return r.ok
  } catch {
    return false
  }
}
