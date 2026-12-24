import { createHmac, timingSafeEqual } from 'crypto'
import type { Payload } from 'payload'
import type { Order, Product } from '@/payload-types'
import { isRedsysApproved } from '@/utils/redsysSignature'
import { sendProductDeliveryEmail, sendProductSaleNotice } from '@/utils/sendProductDeliveryEmail'

// Entrega de los PDF de pago único.
//
// El cobro se confirma por dos caminos: el aviso servidor a servidor de Redsys
// (app/api/products/notify) y la vuelta firmada del cliente a /gracias-programa.
// Los dos pasan por settleProductOrder. El cliente recibe el PDF por otros dos:
// el botón de la página de gracias y el email. Así, si falla uno, queda el otro.

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://planes.rdtraining.es'

// Seis meses: el plan de 12 semanas tiene que poder abrirse otra vez en otro
// móvil. Antes eran 72 horas y los clientes se quedaban sin enlace.
export const DOWNLOAD_DAYS = 180
export const MAX_DOWNLOADS = 15

const DAY_MS = 24 * 60 * 60 * 1000

function secretHmac(text: string): string {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('Falta PAYLOAD_SECRET')
  return createHmac('sha256', secret).update(text).digest('base64url')
}

/** Clave que lleva la URL de vuelta: demuestra que quien la abre hizo ese pedido. */
export function orderKey(orderId: string): string {
  return secretHmac(`pedido:${orderId}`).slice(0, 32)
}

function isOrderKey(orderId: string, key: string): boolean {
  const expected = Buffer.from(orderKey(orderId))
  const received = Buffer.from(key)
  return expected.length === received.length && timingSafeEqual(expected, received)
}

export function thankYouUrl(orderId: string): string {
  return `${SITE_URL}/gracias-programa?pedido=${orderId}&k=${orderKey(orderId)}`
}

/** Botón de descarga directo. `inline` abre el PDF en vez de guardarlo. */
export function downloadHref(token: string, inline = false): string {
  return `/api/products/download?token=${encodeURIComponent(token)}${inline ? '&ver=1' : ''}`
}

/** Los pedidos antiguos, con 72 horas guardadas, también valen seis meses. */
export function downloadValidUntil(order: Order): number {
  const stored = order.downloadExpiresAt ? new Date(order.downloadExpiresAt).getTime() : 0
  return Math.max(stored, new Date(order.createdAt).getTime() + DOWNLOAD_DAYS * DAY_MS)
}

async function findOrder(payload: Payload, orderId: string): Promise<Order | null> {
  if (!orderId) return null
  const result = await payload.find({
    collection: 'orders',
    where: { orderId: { equals: orderId } },
    limit: 1,
    depth: 1,
  })
  return result.docs[0] ?? null
}

/** Pedido de la página de gracias. Sin la clave correcta no devuelve nada. */
export async function findOrderByKey(
  payload: Payload,
  orderId: string,
  key: string
): Promise<Order | null> {
  return isOrderKey(orderId, key) ? findOrder(payload, orderId) : null
}

export type SettleResult = 'paid' | 'denied' | 'not-found'

/**
 * Registra la respuesta de Redsys, con la firma YA verificada. Puede llegar
 * varias veces, incluso a la vez: el enlace de descarga sale siempre igual para
 * un mismo pedido y Resend descarta los emails repetidos.
 */
export async function settleProductOrder(
  payload: Payload,
  decoded: Record<string, string>
): Promise<SettleResult> {
  const orderId = decoded.Ds_Order ?? ''
  const order = await findOrder(payload, orderId)

  if (!order) {
    console.error('[Products] Pedido no encontrado:', orderId)
    return 'not-found'
  }
  if (order.status === 'paid') return 'paid'

  if (!isRedsysApproved(decoded.Ds_Response)) {
    await payload.update({ collection: 'orders', id: order.id, data: { status: 'failed' } })
    console.log(`[Products] ❌ Pedido ${orderId} denegado (código ${decoded.Ds_Response})`)
    return 'denied'
  }

  // Primero queda pagado y con su enlace, y después salen los emails: si un
  // email falla, el cliente ya puede descargar desde la página de gracias.
  const token = secretHmac(`descarga:${orderId}`)
  await payload.update({
    collection: 'orders',
    id: order.id,
    data: {
      status: 'paid',
      downloadToken: token,
      downloadExpiresAt: new Date(Date.now() + DOWNLOAD_DAYS * DAY_MS).toISOString(),
      downloadCount: 0,
    },
  })

  const product = order.product as Product // depth: 1
  const downloadUrl = `${SITE_URL}/descarga?token=${encodeURIComponent(token)}`

  const delivery = await sendProductDeliveryEmail({
    to: order.email,
    productTitle: String(product.title),
    subject: product.deliveryEmailSubject,
    introText: product.deliveryEmailBody,
    downloadUrl,
    orderId,
  })
  if (!delivery.success) {
    console.error(`[Products] Pedido ${orderId}: no ha salido el email de entrega:`, delivery.error)
  }

  const notice = await sendProductSaleNotice({
    buyerEmail: order.email,
    productTitle: String(product.title),
    amountCents: order.amountCents,
    method: decoded.Ds_ProcessedPayMethod === '68' ? 'Bizum' : 'Tarjeta',
    downloadUrl,
    orderId,
    deliveryError: delivery.success ? null : delivery.error ?? 'Error desconocido',
  })
  if (!notice.success) {
    console.error(`[Products] Pedido ${orderId}: no ha salido el aviso de venta:`, notice.error)
  }

  console.log(`[Products] ✅ Pedido ${orderId} pagado (email al cliente: ${delivery.success ? 'sí' : 'NO'})`)
  return 'paid'
}
