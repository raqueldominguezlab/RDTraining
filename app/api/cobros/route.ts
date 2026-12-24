import { NextRequest, NextResponse } from 'next/server'
import { ErrorRedsys, operacionesEntre, type Operacion } from '@/utils/redsysConsulta'

// GET /api/cobros?desde=AAAA-MM-DD&hasta=AAAA-MM-DD — lo cobrado según Redsys,
// para el informe diario. Sin fechas, ayer y hoy. No lleva nombres ni tarjetas.
//
// Se usa desde la versión de prueba, que Vercel solo abre a la cuenta de RD
// Training. En la tienda pública no existe si no se llama con CRON_SECRET.

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const CONCEPTOS: Record<number, string> = {
  4000: 'Plan de 8 semanas (PDF)',
  6000: 'Plan de 12 semanas (PDF)',
  7900: 'Hyrox Online Team (mes)',
  14900: 'Premium One-to-One (mes)',
}

const hoyEnMadrid = (dias = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(Date.now() + dias * 864e5)
const esDia = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))

// Las compras de planes.rdtraining.es y rdtraining.es llevan un pedido que empieza
// por el mes y el día (1224T55AO6ZU). Los enlaces de pago que se crean en Redsys,
// por ejemplo para las cuotas, empiezan por el año y el día del año (6358093957z3).
const esDeLaWeb = (pedido: string) => /^(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[0-9A-Z]{8}$/.test(pedido)

const esCobro = (o: Operacion) => o.tipo !== '3' && o.respuesta !== '' && Number(o.respuesta) <= 100
const esDevolucion = (o: Operacion) => o.tipo === '3' && Number(o.respuesta) === 900
const limpia = (o: Operacion) => ({
  fecha: o.fecha,
  hora: o.hora,
  pedido: o.pedido,
  euros: o.centimos / 100,
  concepto: CONCEPTOS[o.centimos] ?? 'Otro importe',
  origen: esDeLaWeb(o.pedido) ? 'web' : 'enlace de pago',
})

export async function GET(req: NextRequest) {
  const secreto = process.env.CRON_SECRET
  const conClave = !!secreto && req.headers.get('authorization') === `Bearer ${secreto}`
  if (process.env.VERCEL_ENV === 'production' && !conClave) {
    return NextResponse.json({ error: 'No existe' }, { status: 404 })
  }

  const p = req.nextUrl.searchParams
  const desde = p.get('desde') ?? hoyEnMadrid(-1)
  const hasta = p.get('hasta') ?? hoyEnMadrid()
  if (!esDia(desde) || !esDia(hasta) || desde > hasta || Date.parse(hasta) - Date.parse(desde) > 366 * 864e5) {
    return NextResponse.json({ error: 'Fechas no válidas' }, { status: 400 })
  }

  try {
    const todas = await operacionesEntre(desde, hasta)
    const cobros = todas.filter(esCobro).map(limpia)
    const devoluciones = todas.filter(esDevolucion).map(limpia)
    const pagados = new Set(cobros.map((c) => c.pedido))
    const sinTerminar = new Set(todas.filter((o) => o.tipo !== '3' && !pagados.has(o.pedido)).map((o) => o.pedido))
    const porConcepto: Record<string, { cobros: number; euros: number }> = {}
    for (const c of cobros) {
      const x = (porConcepto[`${c.concepto}, ${c.origen}`] ??= { cobros: 0, euros: 0 })
      x.cobros++
      x.euros += c.euros
    }
    return NextResponse.json(
      {
        desde,
        hasta,
        total: { cobros: cobros.length, euros: cobros.reduce((t, c) => t + c.euros, 0) },
        porConcepto,
        cobros,
        devoluciones,
        pagosSinTerminar: sinTerminar.size,
      },
      { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }
    )
  } catch (e) {
    const error = e instanceof ErrorRedsys ? e.message : 'No se ha podido consultar Redsys'
    console.error('[Cobros]', e)
    return NextResponse.json({ error }, { status: 502 })
  }
}
