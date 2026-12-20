import { NextRequest } from 'next/server'
import {
  decodeRedsysParams,
  isRedsysApproved,
  verifyRedsysSignature,
} from '@/utils/redsysSignature'
import { decodeBuyerData, getCheckoutService } from '@/utils/servicePricing'
import { sendServicePaymentEmails } from '@/utils/sendServicePaymentEmails'

// Redsys envía esta notificación servidor-a-servidor cuando termina el pago.
// ES LA ÚNICA PRUEBA FIABLE DE COBRO: la página /contacto?paymentCompleted=true
// y /pago/exito se pueden abrir sin pagar. Solo aquí se avisa a Raquel de que
// el pago está confirmado y se manda la confirmación al cliente.

export async function POST(req: NextRequest) {
  if (!process.env.REDSYS_SECRET_KEY) {
    return new Response('Not configured', { status: 503 })
  }

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return new Response('Bad request', { status: 400 })
  }

  const merchantParamsB64 = formData.get('Ds_MerchantParameters') as string | null
  const signatureReceived = formData.get('Ds_Signature') as string | null

  if (!merchantParamsB64 || !signatureReceived) {
    return new Response('Missing fields', { status: 400 })
  }

  const decoded = decodeRedsysParams(merchantParamsB64)
  if (!decoded) {
    return new Response('Invalid params', { status: 400 })
  }

  // La firma usa el mismo relleno con ceros que al crear el pago
  // (antes se usaba PKCS#7 aquí y la verificación fallaba siempre).
  const orderNumber = decoded.Ds_Order ?? ''
  if (!verifyRedsysSignature(orderNumber, merchantParamsB64, signatureReceived)) {
    console.error('[Payment Notification] Invalid signature for order:', orderNumber)
    return new Response('Invalid signature', { status: 403 })
  }

  if (!isRedsysApproved(decoded.Ds_Response)) {
    console.log(`[Payment Notification] ❌ Order ${orderNumber} denied (code ${decoded.Ds_Response})`)
    return new Response('OK', { status: 200 })
  }

  const buyer = decodeBuyerData(decoded.Ds_MerchantData)
  const paidCents = Number(decoded.Ds_Amount ?? 0)

  if (!buyer) {
    // Pago de un enlace antiguo (sin datos del comprador). Avisamos igualmente.
    console.error(`[Payment Notification] ⚠️ Order ${orderNumber} approved without buyer data`)
  }

  const service = buyer?.s ? await getCheckoutService(buyer.s, buyer.l) : null

  const result = await sendServicePaymentEmails({
    orderId: orderNumber,
    buyer: buyer ?? { s: '', n: '(sin datos)', e: process.env.CONTACT_EMAIL_TO || 'info@rdtraining.es', l: 'es' },
    serviceTitle: service?.title ?? (buyer?.s || 'Servicio'),
    paidCents,
    expectedCents: service?.amountCents ?? null,
    authCode: decoded.Ds_AuthorisationCode,
    payMethod: decoded.Ds_ProcessedPayMethod,
  })

  if (!result.success) {
    // Respondemos error para que Redsys reintente la notificación
    console.error('[Payment Notification] Error enviando aviso de pago:', result.error)
    return new Response('Email error', { status: 500 })
  }

  console.log(`[Payment Notification] ✅ Order ${orderNumber} approved (code ${decoded.Ds_Response}, ${paidCents}c)`)
  return new Response('OK', { status: 200 })
}
