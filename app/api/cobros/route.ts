import { NextRequest, NextResponse } from 'next/server'
import { ErrorRedsys, operacionesEntre, type Operacion } from '@/utils/redsysConsulta'

// Lo cobrado según Redsys, para el informe diario y el gadget del móvil. No lleva
// nombres ni tarjetas.
//   GET /api/cobros          lo de ayer, en hora de Madrid
//   GET /api/cobros?dia=hoy
//   GET /api/cobros?desde=AAAA-MM-DD&hasta=AAAA-MM-DD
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
// Los de la app de entrenamientos (app.rdtraining.es) llevan APP detrás de las cuatro cifras: 8526APP9UDHA.
const esDeLaApp = (pedido: string) => /^\d{4}APP[0-9A-Z]{5}$/.test(pedido)

// Compras de prueba de Jorge: el cobro es real, pero no son ventas. Van aparte, en «pruebas».
const PRUEBAS = new Set(['1224T55AO6ZU', '8526APP9UDHA'])

const esCobro = (o: Operacion) => o.tipo !== '3' && o.respuesta !== '' && Number(o.respuesta) <= 100
const esDevolucion = (o: Operacion) => o.tipo === '3' && Number(o.respuesta) === 900
const limpia = (o: Operacion) => ({
  fecha: o.fecha,
  hora: o.hora,
  pedido: o.pedido,
  euros: o.centimos / 100,
  // En la app solo se vende la programación online, y hay precios especiales: 40 € ahí no es un plan en PDF.
  concepto: esDeLaApp(o.pedido)
    ? o.centimos === 7900 || o.centimos === 14900
      ? CONCEPTOS[o.centimos]
      : 'Programación online, precio especial'
    : (CONCEPTOS[o.centimos] ?? 'Otro importe'),
  origen: esDeLaApp(o.pedido) ? 'app' : esDeLaWeb(o.pedido) ? 'web' : 'enlace de pago',
})

export async function GET(req: NextRequest) {
  const secreto = process.env.CRON_SECRET
  const conClave = !!secreto && req.headers.get('authorization') === `Bearer ${secreto}`
  if (process.env.VERCEL_ENV === 'production' && !conClave) {
    return NextResponse.json({ error: 'No existe' }, { status: 404 })
  }

  const p = req.nextUrl.searchParams
  const unDia = p.get('dia') === 'hoy' ? hoyEnMadrid() : hoyEnMadrid(-1)
  const desde = p.get('desde') ?? unDia
  const hasta = p.get('hasta') ?? p.get('desde') ?? unDia
  if (!esDia(desde) || !esDia(hasta) || desde > hasta || Date.parse(hasta) - Date.parse(desde) > 366 * 864e5) {
    return NextResponse.json({ error: 'Fechas no válidas' }, { status: 400 })
  }

  try {
    const operaciones = await operacionesEntre(desde, hasta)
    const todas = operaciones.filter((o) => !PRUEBAS.has(o.pedido))
    const pruebas = operaciones.filter((o) => PRUEBAS.has(o.pedido) && esCobro(o)).map(limpia)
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
    // Las cifras que dibuja el gadget «Informe de RUK», con sus mismos nombres.
    const deLaWeb = (euros: number) => cobros.filter((c) => c.origen === 'web' && c.euros === euros).length
    const [w8, w12, team, one] = [40, 60, 79, 149].map(deLaWeb) as [number, number, number, number]
    const app = cobros.filter((c) => c.origen === 'app').length
    const total = cobros.reduce((t, c) => t + c.euros, 0)
    const gadget = { day: hasta, w8, w12, team, one, app, other: cobros.length - w8 - w12 - team - one - app, euros: total }
    return NextResponse.json(
      {
        desde,
        hasta,
        total: { cobros: cobros.length, euros: total },
        gadget,
        porConcepto,
        cobros,
        devoluciones,
        pruebas,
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
