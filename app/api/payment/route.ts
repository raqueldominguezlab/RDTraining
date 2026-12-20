import { NextRequest } from 'next/server'
import {
  createRedsysSignature,
  generateProductOrderNumber,
  redsysGatewayUrl,
} from '@/utils/redsysSignature'
import { encodeBuyerData, getCheckoutService } from '@/utils/servicePricing'

// ── Configuración servidor (NUNCA exponer al cliente) ─────────────────────
//   REDSYS_SECRET_KEY   → Clave secreta del panel Santander TPV (Base64)
//   REDSYS_FUC          → Código de comercio
//   REDSYS_TERMINAL     → Terminal (normalmente "1")
//   REDSYS_ENVIRONMENT  → "test" | "production"
//   NEXT_PUBLIC_SITE_URL → URL raíz del sitio
// ─────────────────────────────────────────────────────────────────────────

const FUC      = process.env.REDSYS_FUC ?? ''
const TERMINAL = process.env.REDSYS_TERMINAL ?? '1'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://rdtraining.es'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phoneRegex = /^[+\d][\d\s().-]{5,19}$/

// ── POST /api/payment ─────────────────────────────────────────────────────
// Devuelve los datos firmados para el formulario de redirección a Redsys.
// El importe SIEMPRE sale del servicio guardado en Payload; cualquier
// importe que mande el navegador se ignora.

export async function POST(req: NextRequest) {
  if (!process.env.REDSYS_SECRET_KEY || !FUC) {
    return Response.json({ error: 'Payment gateway not configured' }, { status: 503 })
  }

  let body: {
    servicio?: string
    nombre?: string
    email?: string
    telefono?: string
    acceptTerms?: boolean
    locale?: string
  }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const locale   = body.locale === 'en' ? 'en' : 'es'
  const nombre   = String(body.nombre ?? '').trim()
  const email    = String(body.email ?? '').trim().toLowerCase()
  const telefono = String(body.telefono ?? '').trim()

  if (!nombre || nombre.length > 100) {
    return Response.json({ error: 'invalid_name' }, { status: 400 })
  }
  if (!emailRegex.test(email) || email.length > 254) {
    return Response.json({ error: 'invalid_email' }, { status: 400 })
  }
  if (telefono && !phoneRegex.test(telefono)) {
    return Response.json({ error: 'invalid_phone' }, { status: 400 })
  }
  if (body.acceptTerms !== true) {
    return Response.json({ error: 'terms_required' }, { status: 400 })
  }

  const service = await getCheckoutService(String(body.servicio ?? ''), locale)
  if (!service) {
    return Response.json({ error: 'service_not_available' }, { status: 404 })
  }

  const orderNumber = generateProductOrderNumber()

  const okParams = new URLSearchParams({
    servicio: service.title,
    paymentCompleted: 'true',
    pedido: orderNumber,
    locale,
  })
  const koParams = new URLSearchParams({ servicio: service.slug, locale })

  const merchantParams: Record<string, string> = {
    DS_MERCHANT_AMOUNT:             String(service.amountCents),
    DS_MERCHANT_ORDER:              orderNumber,
    DS_MERCHANT_MERCHANTCODE:       FUC,
    DS_MERCHANT_CURRENCY:           '978',
    DS_MERCHANT_TRANSACTIONTYPE:    '0',
    DS_MERCHANT_TERMINAL:           TERMINAL,
    DS_MERCHANT_MERCHANTURL:        `${SITE_URL}/api/payment/notification`,
    DS_MERCHANT_URLOK:              `${SITE_URL}/contacto?${okParams.toString()}`,
    DS_MERCHANT_URLKO:              `${SITE_URL}/pago/error?${koParams.toString()}`,
    DS_MERCHANT_PRODUCTDESCRIPTION: service.title.slice(0, 125),
    DS_MERCHANT_CONSUMERLANGUAGE:   locale === 'en' ? '2' : '1',
    // Redsys devuelve este campo tal cual en la notificación firmada
    DS_MERCHANT_MERCHANTDATA: encodeBuyerData({
      s: service.slug,
      n: nombre,
      e: email,
      ...(telefono ? { p: telefono } : {}),
      l: locale,
    }),
  }

  const merchantParamsB64 = Buffer.from(JSON.stringify(merchantParams)).toString('base64')
  const signature = createRedsysSignature(orderNumber, merchantParamsB64)

  console.log(`[Payment] Order ${orderNumber} created: ${service.slug} ${service.amountCents}c`)

  return Response.json({
    redsysUrl:             redsysGatewayUrl(),
    Ds_SignatureVersion:   'HMAC_SHA256_V1',
    Ds_MerchantParameters: merchantParamsB64,
    Ds_Signature:          signature,
  })
}
