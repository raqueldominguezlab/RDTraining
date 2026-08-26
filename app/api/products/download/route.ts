import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { createPrivateDownloadUrl } from '@/utils/privateStorage'

const MAX_DOWNLOADS = 15
// Ventana de gracia: varias peticiones seguidas con el mismo token (reintentos
// del navegador, "abrir en Safari" desde el email, URL firmada caducada antes
// de que arrancase la descarga…) cuentan como UNA sola descarga. Se mide con
// `updatedAt` del pedido, que Payload refresca en cada descarga contabilizada,
// para no añadir columnas nuevas a la base de datos.
const GRACE_MS = 15 * 60 * 1000
// Duración de la URL firmada de R2. 60s era demasiado justo en móvil.
const PRESIGNED_TTL_S = 300

// Escáneres de enlaces (antivirus del correo, Safe Links de Outlook, bots de
// previsualización…). Abren el enlace sin que el cliente toque nada, así que
// nunca deben consumir descargas.
const SCANNER_UA =
  /bot|crawler|spider|preview|scanner|slurp|curl|wget|python-requests|okhttp|headless|monitor|proofpoint|barracuda|mimecast|safelinks|bitdefender|avast|whatsapp|telegram|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|google-read-aloud|apis-google/i

const badRequest = (msg: string, status: number) => new NextResponse(msg, { status })

// HEAD lo implementa Next.js automáticamente ejecutando el GET si no se define
// aquí, y eso hacía que cada escaneo del correo gastase una descarga.
// Respondemos sin tocar el contador.
export async function HEAD() {
  return new NextResponse(null, { status: 200 })
}

// GET /api/products/download?token=... — único punto de entrada al PDF.
// Nunca se expone la URL real del bucket: se valida el pedido pagado y se
// redirige a una URL firmada generada al momento.
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? ''

  if (!token) {
    return badRequest('Enlace no válido', 400)
  }

  const userAgent = req.headers.get('user-agent') ?? ''
  const ip = req.headers.get('x-forwarded-for') ?? 'desconocida'

  const payload: any = await getPayload({ config })

  const result = await payload.find({
    collection: 'orders',
    where: { downloadToken: { equals: token } },
    limit: 1,
  })
  const order = result.docs[0]

  if (!order || order.status !== 'paid') {
    return badRequest('Enlace no válido', 403)
  }

  if (!order.downloadExpiresAt || new Date(order.downloadExpiresAt).getTime() < Date.now()) {
    return badRequest(
      'Este enlace ha caducado. Responde al email de compra y te enviamos uno nuevo.',
      410
    )
  }

  // Un escáner de enlaces no descarga nada: le devolvemos una respuesta vacía
  // sin consumir cupo ni firmar una URL del bucket.
  if (SCANNER_UA.test(userAgent)) {
    console.log(`[Products Download] Escáner ignorado en pedido ${order.orderId}: ${userAgent}`)
    return new NextResponse('OK', { status: 200 })
  }

  const now = Date.now()
  const lastAt = order.updatedAt ? new Date(order.updatedAt).getTime() : 0
  const withinGrace = lastAt > 0 && now - lastAt < GRACE_MS

  if (!withinGrace && (order.downloadCount ?? 0) >= MAX_DOWNLOADS) {
    console.warn(
      `[Products Download] Límite alcanzado en pedido ${order.orderId} (${order.downloadCount}) — UA: ${userAgent}`
    )
    return badRequest(
      'Has superado el número de descargas permitidas para este enlace. Responde al email de compra si necesitas ayuda.',
      403
    )
  }

  const productId = typeof order.product === 'object' ? order.product.id : order.product
  const product = await payload.findByID({ collection: 'products', id: productId, depth: 1 })
  const file = product.file
  const fileDoc = typeof file === 'object' ? file : null

  if (!fileDoc?.filename) {
    console.error('[Products Download] Producto sin archivo asociado:', productId)
    return badRequest('Archivo no disponible, contacta con soporte.', 500)
  }

  const objectKey = `product-files/${fileDoc.filename}`
  const downloadFilename = `${String(product.title).replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'descarga'}.pdf`
  const presignedUrl = await createPrivateDownloadUrl(objectKey, downloadFilename, PRESIGNED_TTL_S)

  // Solo se incrementa cuando hay entrega real y fuera de la ventana de gracia.
  if (!withinGrace) {
    await payload.update({
      collection: 'orders',
      id: order.id,
      data: { downloadCount: (order.downloadCount ?? 0) + 1 },
    })
  }

  console.log(
    `[Products Download] Pedido ${order.orderId} — descarga ${
      withinGrace ? '(dentro de ventana de gracia)' : (order.downloadCount ?? 0) + 1
    }/${MAX_DOWNLOADS} — IP ${ip} — UA: ${userAgent}`
  )

  return NextResponse.redirect(presignedUrl, { status: 302 })
}
