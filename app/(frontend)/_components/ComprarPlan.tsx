'use client'

import { useEffect, useRef, useState } from 'react'
import { suggestEmail } from '@/utils/suggestEmail'
import { fechasDelPlan, semanasDe } from '@/utils/planes'

export type Product = {
  id: string
  slug: string
  title: string
  shortDescription: string
  priceCents: number
  image?: { url: string; alt?: string }
}

type Locale = 'es' | 'en'
type Metodo = 'card' | 'bizum'

export const enEuros = (cents: number, locale: Locale) =>
  new Intl.NumberFormat(locale === 'es' ? 'es-ES' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100)

const dia = (fecha: Date, locale: Locale) =>
  fecha.toLocaleDateString(locale === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

const TEXTOS = {
  es: {
    titulo: 'Elige tu plan',
    entrada: 'Elige por el tiempo que te queda hasta tu carrera.',
    plan: (semanas: number) => `${semanas} semanas`,
    fechas: (inicio: string, fin: string) => `Si empiezas el lunes ${inicio}, acabas el ${fin}.`,
    correo: 'Tu correo',
    ayuda: 'Ahí te mando también el PDF.',
    tarjeta: (precio: string) => (precio ? `Pagar ${precio} con tarjeta` : 'Pagar con tarjeta'),
    bizum: (precio: string) => (precio ? `Pagar ${precio} con Bizum` : 'Pagar con Bizum'),
    abriendo: 'Abriendo el pago…',
    seguro: 'Pago seguro con Redsys. Nada más pagar, descargas el plan.',
    faltaPlan: 'Elige primero un plan.',
    faltaCorreo: 'Escribe tu correo para que te mande el PDF.',
    malCorreo: 'Revisa el correo: le falta algo. Ejemplo: tu@correo.com',
    seguroCorreo: (email: string) => `¿Seguro que tu correo es ${email}?`,
    cambiar: (email: string) => `Cambiar a ${email}`,
    dejar: 'Si está bien, pulsa otra vez el botón de pagar.',
    fallo: 'No se ha podido abrir el pago y no se te ha cobrado nada. Prueba otra vez y, si sigue igual, escríbeme a info@rdtraining.es',
  },
  en: {
    titulo: 'Choose your plan',
    entrada: 'Choose by the time you have left until your race.',
    plan: (semanas: number) => `${semanas} weeks`,
    fechas: (inicio: string, fin: string) => `Start on Monday ${inicio} and you finish on ${fin}.`,
    correo: 'Your email',
    ayuda: 'I will also send you the PDF there.',
    tarjeta: (precio: string) => (precio ? `Pay ${precio} by card` : 'Pay by card'),
    bizum: (precio: string) => (precio ? `Pay ${precio} with Bizum` : 'Pay with Bizum'),
    abriendo: 'Opening the payment…',
    seguro: 'Secure payment with Redsys. You download the plan as soon as you pay.',
    faltaPlan: 'Choose a plan first.',
    faltaCorreo: 'Enter your email so I can send you the PDF.',
    malCorreo: 'Check the email: something is missing. Example: you@email.com',
    seguroCorreo: (email: string) => `Are you sure your email is ${email}?`,
    cambiar: (email: string) => `Change to ${email}`,
    dejar: 'If it is right, press the payment button again.',
    fallo: 'The payment could not be opened and you have not been charged. Try again and, if it keeps failing, email me at info@rdtraining.es',
  },
} as const

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BOTON =
  'flex min-h-13 w-full cursor-pointer items-center justify-center rounded-lg px-6 py-3 text-center text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-600 disabled:cursor-wait disabled:opacity-60 dark:focus-visible:outline-white'

/** Un solo formulario para todos los planes: elegir, escribir el correo y pagar. */
export default function ComprarPlan({ products, locale, hoy }: { products: Product[]; locale: Locale; hoy: string }) {
  const [slug, setSlug] = useState(products.length === 1 ? products[0].slug : '')
  const [email, setEmail] = useState('')
  const [pagando, setPagando] = useState<Metodo | null>(null)
  const [aviso, setAviso] = useState<{ de: 'plan' | 'correo' | 'pago'; texto: string } | null>(null)
  // Correo por el que ya se ha preguntado; si lo deja igual, se da por bueno.
  const [preguntado, setPreguntado] = useState<string | null>(null)
  const planes = useRef<HTMLFieldSetElement>(null)
  const correo = useRef<HTMLInputElement>(null)
  const t = TEXTOS[locale]

  // Quien vuelve atrás desde el banco encuentra la página tal como la dejó: sin
  // esto, los botones se quedarían apagados en «Abriendo el pago…».
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (e.persisted) setPagando(null)
    }
    window.addEventListener('pageshow', alVolver)
    return () => window.removeEventListener('pageshow', alVolver)
  }, [])

  const elegido = products.find((p) => p.slug === slug)
  const precio = elegido ? enEuros(elegido.priceCents, locale) : ''
  const sugerencia = preguntado === email ? suggestEmail(email) : null

  const pagar = async (payMethod: Metodo) => {
    setAviso(null)
    if (!elegido) {
      setAviso({ de: 'plan', texto: t.faltaPlan })
      planes.current?.querySelector('input')?.focus()
      return
    }
    if (!CORREO.test(email.trim())) {
      setAviso({ de: 'correo', texto: email.trim() ? t.malCorreo : t.faltaCorreo })
      correo.current?.focus()
      return
    }
    if (preguntado !== email && suggestEmail(email)) {
      setPreguntado(email)
      return
    }
    setPagando(payMethod)
    try {
      const res = await fetch('/api/products/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: elegido.slug, email, payMethod }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      const form = document.createElement('form')
      form.method = 'POST'
      form.action = data.redsysUrl
      for (const name of ['Ds_SignatureVersion', 'Ds_MerchantParameters', 'Ds_Signature']) {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = name
        input.value = data[name]
        form.appendChild(input)
      }
      document.body.appendChild(form)
      form.submit()
    } catch {
      setAviso({ de: 'pago', texto: t.fallo })
      setPagando(null)
    }
  }

  const mensaje = (de: 'plan' | 'correo' | 'pago') =>
    aviso?.de === de && (
      <p role="alert" className="mt-2 text-base leading-6 text-red-700 dark:text-red-400">
        {aviso.texto}
      </p>
    )

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 md:grid md:grid-cols-2 md:gap-16 md:py-20">
      <div>
        <h2 className="text-[28px] leading-9 font-bold text-neutral-950 md:text-4xl md:leading-tight dark:text-white">{t.titulo}</h2>
        <p className="mt-3 max-w-md text-base leading-7 text-neutral-700 md:text-lg md:leading-8 dark:text-neutral-300">{t.entrada}</p>
      </div>

      <form
        noValidate
        className="mt-6 md:mt-0"
        onSubmit={(e) => {
          e.preventDefault()
          pagar('card')
        }}
      >
        <fieldset ref={planes}>
          <legend className="sr-only">{t.titulo}</legend>
          <div className="flex flex-col gap-3">
            {products.map((product) => {
              const semanas = semanasDe(product.slug)
              const { inicio, fin } = fechasDelPlan(hoy, semanas ?? 1)
              return (
                <label
                  key={product.slug}
                  className="flex cursor-pointer gap-3 rounded-xl border-2 border-neutral-300 p-4 has-checked:border-accent-600 has-checked:bg-accent-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-600 dark:border-neutral-600 dark:has-checked:border-accent-400 dark:has-checked:bg-accent-900/40"
                >
                  <input
                    type="radio"
                    name="plan"
                    value={product.slug}
                    checked={slug === product.slug}
                    onChange={() => {
                      setSlug(product.slug)
                      setAviso(null)
                    }}
                    className="mt-1 h-5 w-5 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-neutral-500 checked:border-6 checked:border-accent-600 focus:outline-none dark:border-neutral-400 dark:checked:border-accent-400"
                  />
                  <span className="flex-1">
                    <span className="flex items-baseline justify-between gap-4 text-xl leading-7 font-semibold text-neutral-950 dark:text-white">
                      <span>{semanas ? t.plan(semanas) : product.title}</span>
                      <span className="whitespace-nowrap">{enEuros(product.priceCents, locale)}</span>
                    </span>
                    <span className="mt-1 block text-base leading-6 text-neutral-700 dark:text-neutral-300">
                      {semanas ? t.fechas(dia(inicio, locale), dia(fin, locale)) : product.shortDescription}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
          {mensaje('plan')}
        </fieldset>

        <label htmlFor="correo" className="mt-6 block text-base leading-6 font-semibold text-neutral-950 dark:text-white">
          {t.correo}
        </label>
        <input
          ref={correo}
          id="correo"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (aviso?.de === 'correo') setAviso(null)
          }}
          aria-describedby="correo-ayuda"
          aria-invalid={aviso?.de === 'correo'}
          className="mt-2 h-13 w-full rounded-lg border-2 border-neutral-500 bg-white px-4 text-base text-neutral-950 focus:border-accent-600 focus:outline-none dark:border-neutral-400 dark:bg-neutral-900 dark:text-white dark:focus:border-accent-400"
        />
        {mensaje('correo') || (
          <p id="correo-ayuda" className="mt-2 text-base leading-6 text-neutral-700 dark:text-neutral-300">
            {t.ayuda}
          </p>
        )}

        {sugerencia && (
          <div role="alert" className="mt-4 rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-base text-neutral-950 dark:bg-amber-950 dark:text-white">
            <p className="font-semibold break-words">{t.seguroCorreo(email)}</p>
            <button
              type="button"
              onClick={() => setEmail(sugerencia)}
              className="mt-3 min-h-11 w-full cursor-pointer rounded-lg bg-amber-400 px-3 py-2 font-semibold break-words text-neutral-950"
            >
              {t.cambiar(sugerencia)}
            </button>
            <p className="mt-3">{t.dejar}</p>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3">
          <button type="submit" disabled={pagando !== null} className={`${BOTON} bg-accent-600 text-white hover:bg-accent-700`}>
            {pagando === 'card' ? t.abriendo : t.tarjeta(precio)}
          </button>
          <button
            type="button"
            onClick={() => pagar('bizum')}
            disabled={pagando !== null}
            className={`${BOTON} border-2 border-neutral-500 text-neutral-950 hover:border-neutral-950 dark:border-neutral-400 dark:text-white dark:hover:border-white`}
          >
            {pagando === 'bizum' ? t.abriendo : t.bizum(precio)}
          </button>
        </div>
        {mensaje('pago')}
        <p className="mt-3 text-base leading-6 text-neutral-700 dark:text-neutral-300">{t.seguro}</p>
      </form>
    </div>
  )
}
