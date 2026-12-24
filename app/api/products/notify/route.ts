import { NextRequest } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { settleProductOrder } from '@/utils/productDelivery'
import { decodeRedsysParams, verifyRedsysSignature } from '@/utils/redsysSignature'

// POST /api/products/notify — aviso servidor a servidor de Redsys. Confirma la
// venta aunque el cliente cierre la página del banco. La otra vía es la vuelta
// firmada a /gracias-programa; las dos usan settleProductOrder.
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

  const orderId = decoded.Ds_Order ?? ''
  if (!verifyRedsysSignature(orderId, merchantParamsB64, signatureReceived)) {
    console.error('[Products Notification] Invalid signature for order:', orderId)
    return new Response('Invalid signature', { status: 403 })
  }

  const payload = await getPayload({ config })
  const result = await settleProductOrder(payload, decoded)

  return result === 'not-found'
    ? new Response('Order not found', { status: 404 })
    : new Response('OK', { status: 200 })
}
