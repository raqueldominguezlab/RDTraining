import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@payload-config'
import { downloadHref, findOrderByKey, settleProductOrder } from '@/utils/productDelivery'
import { decodeRedsysParams, verifyRedsysSignature } from '@/utils/redsysSignature'
import { SHOP_EMAIL } from '@/utils/sendProductDeliveryEmail'
import ProductDownload from './ProductDownload'

export const metadata: Metadata = {
  title: 'Pago completado – RDTraining',
  robots: { index: false, follow: false },
}

type Search = Record<string, string | string[] | undefined>
const text = (value: Search[string]) => (typeof value === 'string' ? value : '')

// Página a la que vuelve el cliente desde Redsys (URLOK). Abrirla no da acceso a
// nada: el PDF solo aparece si el pedido consta como pagado y la URL lleva su
// clave. Si Redsys añade su respuesta firmada, sirve también para confirmar el
// cobro cuando el aviso servidor a servidor no llega.
export default async function GraciasProgramaPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  const search = await searchParams
  const orderId = text(search.pedido)
  const key = text(search.k)
  const payload = orderId ? await getPayload({ config }) : null

  // Un "+" del base64 llega como espacio en la URL.
  const params = text(search.Ds_MerchantParameters).replace(/ /g, '+')
  if (payload && params) {
    const decoded = decodeRedsysParams(params)
    const signature = text(search.Ds_Signature).replace(/ /g, '+')
    if (
      decoded?.Ds_Order === orderId &&
      verifyRedsysSignature(orderId, params, signature)
    ) {
      await settleProductOrder(payload, decoded)
    }
  }

  const order = payload ? await findOrderByKey(payload, orderId, key) : null

  return (
    <section className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8 text-center">
        {order ? (
          <ProductDownload
            orderId={orderId}
            orderKey={key}
            email={order.email}
            supportEmail={SHOP_EMAIL}
            initialDownloadUrl={
              order.status === 'paid' && order.downloadToken
                ? downloadHref(order.downloadToken)
                : null
            }
          />
        ) : (
          <>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Gracias por tu compra
            </h1>
            <p className="text-gray-600 dark:text-gray-300">
              En unos minutos recibirás un email con tu PDF. Mira también en la carpeta de spam. Si no
              te llega, escríbenos a {SHOP_EMAIL}
            </p>
          </>
        )}
        <Link
          href="/"
          className="inline-block mt-8 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 text-sm transition-colors"
        >
          Volver al inicio
        </Link>
      </div>
    </section>
  )
}
