import { getPayload } from 'payload'
import config from '@payload-config'

// Precio de los servicios (planes) leído SIEMPRE de Payload en el servidor.
// Nunca se acepta un importe que venga del navegador (URL, body, etc.).

export type CheckoutService = {
  slug: string
  title: string
  amountCents: number
  period: string
}

type Locale = 'es' | 'en'

function toCheckoutService(doc: any): CheckoutService | null {
  const amount = Number(doc?.price?.amount)
  const period = String(doc?.price?.period ?? 'monthly')
  if (!doc?.slug || !Number.isFinite(amount) || amount <= 0) return null
  if (period === 'on-request') return null
  if ((doc?.price?.currency ?? 'EUR') !== 'EUR') return null // Redsys: solo EUR (978)
  return {
    slug: String(doc.slug),
    title: String(doc.title ?? doc.slug),
    amountCents: Math.round(amount * 100),
    period,
  }
}

/**
 * Busca un servicio activo por slug. Por compatibilidad con enlaces antiguos
 * (`/pago?servicio=<título>`) también acepta el título en español o inglés.
 * Devuelve null si no existe, no está activo o no tiene precio pagable online.
 */
export async function getCheckoutService(
  servicio: string,
  locale: Locale = 'es',
): Promise<CheckoutService | null> {
  const value = String(servicio ?? '').trim().slice(0, 200)
  if (!value) return null

  const payload: any = await getPayload({ config })

  const bySlug = await payload.find({
    collection: 'services',
    where: { and: [{ slug: { equals: value } }, { active: { equals: true } }] },
    locale,
    limit: 1,
    depth: 0,
  })
  if (bySlug.docs[0]) return toCheckoutService(bySlug.docs[0])

  for (const titleLocale of [locale, locale === 'es' ? 'en' : 'es'] as Locale[]) {
    const byTitle = await payload.find({
      collection: 'services',
      where: { and: [{ title: { equals: value } }, { active: { equals: true } }] },
      locale: titleLocale,
      limit: 1,
      depth: 0,
    })
    if (byTitle.docs[0]) {
      // Volvemos a leer en el idioma pedido para mostrar el título correcto
      const doc = await payload.findByID({
        collection: 'services',
        id: byTitle.docs[0].id,
        locale,
        depth: 0,
      })
      return toCheckoutService(doc)
    }
  }

  return null
}

export function formatEuros(cents: number, locale: Locale = 'es'): string {
  return new Intl.NumberFormat(locale === 'es' ? 'es-ES' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100)
}

export function periodLabel(period: string, locale: Locale = 'es'): string {
  const es: Record<string, string> = {
    monthly: '1 mes',
    quarterly: '3 meses',
    yearly: '1 año',
    'per-session': '1 sesión',
  }
  const en: Record<string, string> = {
    monthly: '1 month',
    quarterly: '3 months',
    yearly: '1 year',
    'per-session': '1 session',
  }
  return (locale === 'es' ? es : en)[period] ?? ''
}

// ── Datos del comprador que viajan a Redsys (Ds_MerchantData) ───────────────
// Redsys los devuelve tal cual en la notificación firmada, así que sirven para
// saber quién ha pagado sin depender de la página de éxito.

export type BuyerData = {
  s: string // slug del servicio
  n: string // nombre
  e: string // email
  p?: string // teléfono
  l: Locale
}

export function encodeBuyerData(data: BuyerData): string {
  return Buffer.from(JSON.stringify(data), 'utf8').toString('base64url')
}

export function decodeBuyerData(raw: string | undefined | null): BuyerData | null {
  if (!raw) return null
  try {
    const cleaned = decodeURIComponent(String(raw)).trim()
    const parsed = JSON.parse(Buffer.from(cleaned, 'base64url').toString('utf8'))
    if (!parsed || typeof parsed.e !== 'string') return null
    return {
      s: String(parsed.s ?? ''),
      n: String(parsed.n ?? ''),
      e: String(parsed.e),
      p: parsed.p ? String(parsed.p) : undefined,
      l: parsed.l === 'en' ? 'en' : 'es',
    }
  } catch {
    return null
  }
}

export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Dirección que se toca para escribir. Codificada: lo que ponga el cliente no puede añadir destinatarios. */
export function mailLink(email: string): string {
  const to = encodeURIComponent(email).replace(/%40/g, '@').replace(/%2B/g, '+')
  return `<a href="mailto:${escapeHtml(to)}">${escapeHtml(email)}</a>`
}
