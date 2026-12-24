import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { downloadHref, findOrderByKey } from '@/utils/productDelivery'

// GET /api/products/status?pedido=...&k=... — lo consulta /gracias-programa
// mientras espera la confirmación del banco. Sin la clave del pedido, 404.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const payload = await getPayload({ config })
  const order = await findOrderByKey(
    payload,
    searchParams.get('pedido') ?? '',
    searchParams.get('k') ?? ''
  )

  if (!order) {
    return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
  }

  return NextResponse.json(
    {
      status: order.status,
      downloadUrl:
        order.status === 'paid' && order.downloadToken ? downloadHref(order.downloadToken) : null,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
