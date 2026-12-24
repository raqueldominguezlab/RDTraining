import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { ProductBuyCard, type Product } from '../../_components/ServicesClient'
import { fechasCarrera, planRecomendado, type Semanas } from '@/utils/fechasCarrera'
import { pedirInforme, type Informe } from '@/utils/informeTest'
import { SHOP_EMAIL } from '@/utils/sendProductDeliveryEmail'
import Avisame from './Avisame'
import BarraPlan from './BarraPlan'
import Vista from './Vista'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Tu informe y tu plan',
  description: 'Tu puntuación, lo que te frena y el plan para llegar a tu próximo HYROX.',
  robots: { index: false, follow: false },
}

// En el orden de la carrera.
const RECORRIDO = [
  { clave: 'Running', nombre: 'Carrera', medida: '8 × 1 km, uno antes de cada estación' },
  { clave: 'SkiErg', nombre: 'SkiErg', medida: '1.000 m' },
  { clave: 'Sled Push', nombre: 'Sled push', medida: '50 m' },
  { clave: 'Sled Pull', nombre: 'Sled pull', medida: '50 m' },
  { clave: 'Burpee Broad Jumps', nombre: 'Burpee broad jumps', medida: '80 m' },
  { clave: 'Remo', nombre: 'Remo', medida: '1.000 m' },
  { clave: 'Farmer Carry', nombre: 'Farmer carry', medida: '200 m' },
  { clave: 'Sandbag Lunges', nombre: 'Sandbag lunges', medida: '100 m' },
  { clave: 'Wall Balls', nombre: 'Wall balls', medida: '100 repeticiones' },
]

const EN_LETRA = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']

const H2 = 'text-2xl font-bold leading-tight md:text-3xl'

type Subida = { url?: string; alt?: string; mimeType?: string } | string | null | undefined
type Ficha = Omit<Product, 'image'> & { image?: Subida }

const subida = (m: Subida) => (typeof m === 'object' ? m : null)

async function cargarTienda() {
  // payload-types.ts no conoce aún el idioma «es» ni las páginas globales (ver
  // app/(frontend)/page.tsx, que hace lo mismo).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload: any = await getPayload({ config })
  const [productos, portada] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { active: { equals: true } },
      locale: 'es',
      limit: 50,
    }),
    payload.findGlobal({ slug: 'home-hero', locale: 'es' }).catch(() => null),
  ])
  const planes: Product[] = productos.docs.map((p: Ficha) => {
    const imagen = subida(p.image)
    return {
      id: String(p.id),
      slug: p.slug,
      title: p.title,
      shortDescription: p.shortDescription,
      priceCents: p.priceCents,
      image: imagen?.url ? { url: imagen.url, alt: imagen.alt || p.title } : undefined,
    }
  })
  const foto = subida(portada?.heroImage as Subida)
  return {
    plan: (semanas: Semanas) => planes.find((p) => p.slug === `hyrox-${semanas}-semanas`),
    foto: foto?.url && !foto.mimeType?.startsWith('video/') ? foto.url : null,
  }
}

export default async function TuPlanPage({ params }: { params: Promise<{ ficha: string }> }) {
  const { ficha } = await params
  // Si el informe no se puede leer, la página sigue sirviendo para comprar.
  const [informe, tienda] = await Promise.all([
    pedirInforme(ficha).catch((e) => {
      console.error('Informe del test no disponible:', e)
      return undefined
    }),
    cargarTienda(),
  ])
  if (informe === null) redirect('/')

  const fechas = fechasCarrera()
  const semanas = planRecomendado(fechas)
  const plan = tienda.plan(semanas)
  const otro = tienda.plan(semanas === 12 ? 8 : 12)
  const euros = (p: Product) => `${p.priceCents / 100}\u00a0€`.replace('.', ',')

  return (
    <div className="font-[family-name:var(--font-poppins)] text-[17px] leading-relaxed text-gray-900 dark:text-gray-100">
      {ficha === 'ejemplo' && (
        <p className="bg-warning-500 px-5 py-2 text-center text-sm font-semibold text-gray-900">
          Ejemplo con datos inventados
        </p>
      )}

      <header className="relative isolate overflow-hidden bg-black text-white">
        {tienda.foto && (
          <img
            src={tienda.foto}
            alt="Raquel Domínguez con su medalla de HYROX"
            className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_25%]"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/75 to-black/10 md:bg-gradient-to-r" />
        <div className="mx-auto flex max-w-5xl flex-col gap-7 px-5 pt-[58vw] pb-10 md:pt-24 md:pb-24">
          {informe && <Dorsal informe={informe} />}
          <div className="max-w-xl">
            <h1 className="text-[2.1rem] font-bold leading-[1.12] md:text-5xl">
              {informe?.nombre ? `${informe.nombre}, tu informe y tu plan` : 'Tu informe y tu plan'}
            </h1>
            <p className="mt-4 text-lg text-gray-200">{resumen(informe)}</p>
            {plan && (
              <a
                href={`#${plan.slug}`}
                className="mt-6 inline-block rounded-lg bg-accent-600 px-7 py-4 font-semibold text-white hover:bg-accent-700"
              >
                Ir a mi plan
              </a>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-5">
        {informe && (
          <>
            <section className="pt-14">
              <h2 className={H2}>De dónde salen tus {informe.puntuacion} puntos</h2>
              <dl className="mt-6 flex flex-col gap-5">
                {informe.partes.map((p) => (
                  <div key={p.nombre}>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt>{p.nombre}</dt>
                      <dd className="font-semibold tabular-nums">
                        {p.valor} de {p.max}
                      </dd>
                    </div>
                    <div className="mt-1.5 h-2.5 rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden>
                      <div
                        className="h-full rounded-full bg-accent-500"
                        style={{ width: `${(p.valor / p.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </dl>
              <Margen partes={informe.partes} />
            </section>

            <Recorrido informe={informe} />

            <section className="pt-14">
              <h2 className={H2}>Tu semana</h2>
              <p className="mt-4">{informe.semana}</p>
              <p className="mt-4 text-base text-gray-600 dark:text-gray-400">
                Si tienes alguna lesión, adáptalo con tu fisio o tu entrenador.
              </p>
            </section>
          </>
        )}

        {fechas.some((f) => f.semanas) && (
          <section className="pt-14">
            <h2 className={H2}>Cuándo te toca empezar</h2>
            <ul className="mt-5 divide-y divide-gray-200 border-y border-gray-200 dark:divide-gray-700 dark:border-gray-700">
              {fechas.map((f) => (
                <li key={f.nombre} className="py-4">
                  <p>
                    <strong className="font-semibold">{f.nombre}</strong>, {f.cuando}
                  </p>
                  <p className="text-gray-600 dark:text-gray-400">
                    {f.semanas
                      ? `Empieza ${f.empieza} con el plan de ${f.semanas} semanas.`
                      : 'Ya no da tiempo a hacer un plan entero.'}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {plan && (
          <section className="pt-14">
            <h2 className={H2}>El plan que te recomiendo</h2>
            <p className="mt-4">
              {semanas} semanas para llegar a la salida en tu mejor estado físico.{' '}
              {encaje(informe)}
            </p>
            <ul className="mt-5 list-disc space-y-2 pl-5 marker:text-accent-500">
              <li>Cada sesión explicada paso a paso, para que no tengas que adivinar nada</li>
              <li>Un simulacro, para que llegues al día de la carrera sabiendo a qué te enfrentas</li>
              <li>Lo descargas en PDF nada más pagar, y te llega también por correo</li>
            </ul>
            <div className="mt-8">
              <ProductBuyCard product={plan} locale="es" origen="test" />
            </div>
            {otro && (
              <details className="mt-6 rounded-2xl border border-gray-300 dark:border-gray-700">
                <summary className="cursor-pointer px-5 py-4 font-semibold">
                  Prefiero el de {semanas === 12 ? 8 : 12} semanas, {euros(otro)}
                </summary>
                <div className="px-4 pb-4">
                  <ProductBuyCard product={otro} locale="es" origen="test" />
                </div>
              </details>
            )}
          </section>
        )}

        {informe && (
          <section className="py-14">
            <h2 className={H2}>¿Ahora no te viene bien?</h2>
            <p className="mt-4 mb-6">
              Te aviso por correo cuando saque planes nuevos u ofertas. Para dejar de recibirlos,
              basta con que respondas «baja».
            </p>
            <Avisame ficha={ficha} />
          </section>
        )}
        <p className="pb-28 md:pb-16">
          ¿Dudas antes de empezar? Escríbeme a{' '}
          <a href={`mailto:${SHOP_EMAIL}`} className="font-semibold underline underline-offset-4">
            {SHOP_EMAIL}
          </a>
          .<br />
          Raquel
        </p>
      </div>

      {informe && ficha !== 'ejemplo' && <Vista ficha={ficha} />}
      {plan && (
        <BarraPlan destino={plan.slug} plan={`Plan de ${semanas} semanas`} precio={euros(plan)} />
      )}
    </div>
  )
}

function resumen(informe: Informe | undefined): string {
  if (!informe) return 'Ahora mismo no puedo abrir tu informe. Prueba otra vez en unos minutos.'
  const { puntuacion, puntuacionEnviada, nivel } = informe
  return puntuacionEnviada === null
    ? `Tienes ${puntuacion} puntos de 100: nivel ${nivel.toLowerCase()}.`
    : `Tienes ${puntuacion} puntos de 100: nivel ${nivel.toLowerCase()}. El test te dio ${puntuacionEnviada} porque leyó mal tu tiempo de 5 km.`
}

function encaje(informe: Informe | undefined): string {
  if (!informe) return 'Son 5–6 sesiones por semana.'
  if (informe.pocosDias)
    return `Son 5–6 sesiones por semana, más de las que haces ahora. Si no puedes sumar días, escríbeme antes a ${SHOP_EMAIL} y te digo si te encaja.`
  if (informe.cuatroDias)
    return 'Son 5–6 sesiones por semana: tendrías que sumar al menos una a las cuatro que ya haces.'
  return 'Son 5–6 sesiones por semana, los días que ya entrenas.'
}

/** Dorsal de carrera con la puntuación como número. */
function Dorsal({ informe }: { informe: Informe }) {
  return (
    <div className="relative w-52 -rotate-2 rounded-md bg-white text-gray-900 shadow-2xl md:w-60">
      <p className="rounded-t-md bg-accent-600 py-2 text-center text-sm font-semibold text-white">
        Test HYROX
      </p>
      {['left-2 top-2', 'right-2 top-2', 'left-2 bottom-2', 'right-2 bottom-2'].map((sitio) => (
        <span key={sitio} aria-hidden className={`absolute ${sitio} size-2.5 rounded-full bg-gray-900`} />
      ))}
      <p className="pt-3 text-center text-[6.5rem] font-extrabold leading-none tracking-tighter tabular-nums md:text-[7.5rem]">
        {informe.puntuacion}
        <span className="sr-only"> puntos de 100</span>
      </p>
      <p className="truncate px-7 pt-1 pb-3 text-center text-xl font-bold" aria-hidden>
        {informe.nombre || informe.nivel}
      </p>
    </div>
  )
}

/** Dónde quedan más puntos por ganar, sin contar el objetivo. */
function Margen({ partes }: { partes: Informe['partes'] }) {
  const [mayor] = partes
    .filter((p) => p.nombre !== 'Objetivo')
    .map((p) => ({ nombre: p.nombre, puntos: p.max - p.valor }))
    .sort((a, b) => b.puntos - a.puntos)
  if (!mayor || mayor.puntos === 0) return null
  const donde: Record<string, string> = {
    Running: 'corriendo',
    'Experiencia en HYROX': 'compitiendo más',
    'Entrenamiento semanal': 'entrenando más días',
  }
  return (
    <p className="mt-6">
      Donde más margen tienes es {donde[mayor.nombre] ?? mayor.nombre}: te quedan {mayor.puntos} puntos
      por ganar.
    </p>
  )
}

function Recorrido({ informe }: { informe: Informe }) {
  const consejos = new Map(informe.frenos.map((f) => [f.clave, f]))
  const n = informe.frenos.length
  return (
    <section className="pt-14">
      <h2 className={H2}>Tu carrera, de la salida a la meta</h2>
      <p className="mt-4">
        {informe.noSabe
          ? 'No tienes claro qué es lo que más te frena. Así lo descubres:'
          : n === 1
            ? 'En rosa, lo que más te frena y cómo lo trabajaría yo.'
            : `En rosa, las ${EN_LETRA[n]} cosas que te frenan y cómo las trabajaría yo.`}
      </p>
      {informe.noSabe && <p className="mt-4 font-semibold">{informe.frenos[0]?.texto}</p>}
      <ol className="mt-8 ml-2.5 border-l-2 border-gray-300 dark:border-gray-700">
        {RECORRIDO.map((e) => {
          const consejo = consejos.get(e.clave)
          return consejo ? (
            <li key={e.clave} className="relative pt-3 pb-7 pl-7">
              <span
                aria-hidden
                className="absolute top-[1.1rem] -left-[11px] size-5 rounded-full bg-accent-500 ring-4 ring-white dark:ring-black"
              />
              <h3 className="text-xl font-bold">{e.nombre}</h3>
              <p className="text-base text-gray-600 dark:text-gray-400">{e.medida}</p>
              <p className="mt-2">{consejo.texto}</p>
            </li>
          ) : (
            <li key={e.clave} className="relative py-1.5 pl-7 text-base text-gray-600 dark:text-gray-400">
              <span
                aria-hidden
                className="absolute top-[0.95rem] -left-[7px] size-3 rounded-full border-2 border-gray-400 bg-white dark:bg-black"
              />
              {e.nombre}, {e.medida}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
