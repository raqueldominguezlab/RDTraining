import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { downloadValidUntil, MAX_DOWNLOADS } from '@/utils/productDelivery'
import { createPrivateDownloadUrl } from '@/utils/privateStorage'
import { SHOP_EMAIL } from '@/utils/sendProductDeliveryEmail'

// Varias peticiones seguidas (reintentos del navegador, "abrir en Safari" desde
// el email…) cuentan como UNA descarga. Se mide con `updatedAt` del pedido, que
// Payload refresca en cada descarga contada, para no añadir columnas nuevas.
const GRACE_MS = 15 * 60 * 1000
// Duración de la URL firmada de R2. 60 s era muy justo en el móvil.
const PRESIGNED_TTL_S = 300

const reject = (message: string, status: number) =>
  new NextResponse(`${message} Escríbenos a ${SHOP_EMAIL} y te ayudamos.`, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })

// Sin esto, Next.js responde a HEAD ejecutando el GET y cada escaneo del
// antivirus del correo gastaba una descarga.
export async function HEAD() {
  return new NextResponse(null, { status: 200 })
}

// GET /api/products/download?token=... — único punto de entrada al PDF.
// Nunca se expone la URL real del bucket: se valida el pedido pagado y se
// redirige a una URL firmada generada al momento.
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? ''
  const inline = req.nextUrl.searchParams.get('ver') === '1'

  if (!token) {
    return reject('Enlace no válido.', 400)
  }

  const payload = await getPayload({ config })

  const result = await payload.find({
    collection: 'orders',
    where: { downloadToken: { equals: token } },
    limit: 1,
  })
  const order = result.docs[0]

  if (!order || order.status !== 'paid') {
    return reject('Enlace no válido.', 403)
  }

  if (downloadValidUntil(order) < Date.now()) {
    return reject('Este enlace ha caducado.', 410)
  }

  // La primera descarga cuenta siempre: así se ve en el pedido quién no lo ha abierto.
  const downloads = order.downloadCount ?? 0
  const withinGrace =
    downloads > 0 && Date.now() - new Date(order.updatedAt).getTime() < GRACE_MS

  if (!withinGrace && downloads >= MAX_DOWNLOADS) {
    console.warn(`[Products Download] Límite alcanzado en el pedido ${order.orderId}`)
    return reject('Has superado el número de descargas de este enlace.', 403)
  }

  const productId = typeof order.product === 'object' ? order.product.id : order.product
  const product = await payload.findByID({ collection: 'products', id: productId, depth: 1 })
  const file = product.file
  const fileDoc = typeof file === 'object' ? file : null

  if (!fileDoc?.filename) {
    console.error('[Products Download] Producto sin archivo asociado:', productId)
    return reject('Archivo no disponible.', 500)
  }

  if (!withinGrace) {
    await payload.update({
      collection: 'orders',
      id: order.id,
      data: { downloadCount: downloads + 1 },
    })
  }

  const objectKey = `product-files/${fileDoc.filename}`
  const downloadFilename = `${String(product.title).replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'descarga'}.pdf`
  const presignedUrl = await createPrivateDownloadUrl(
    objectKey,
    downloadFilename,
    PRESIGNED_TTL_S,
    inline
  )

  return NextResponse.redirect(presignedUrl, { status: 302 })
}
