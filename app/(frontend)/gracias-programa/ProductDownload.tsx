'use client'

import { useEffect, useState } from 'react'

interface Props {
  orderId: string
  orderKey: string
  email: string
  supportEmail: string
  /** null mientras el banco no confirma el pago */
  initialDownloadUrl: string | null
}

const POLL_MS = 3000
const MAX_POLLS = 60 // tres minutos

// Botón de descarga de la página de gracias. Si el cliente vuelve antes de que
// el banco avise, pregunta cada pocos segundos hasta que el pago consta.
export default function ProductDownload({
  orderId,
  orderKey,
  email,
  supportEmail,
  initialDownloadUrl,
}: Props) {
  const [downloadUrl, setDownloadUrl] = useState(initialDownloadUrl)
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (downloadUrl) return
    let polls = 0
    const timer = setInterval(async () => {
      polls++
      try {
        const query = new URLSearchParams({ pedido: orderId, k: orderKey })
        const res = await fetch(`/api/products/status?${query}`, { cache: 'no-store' })
        const data = res.ok ? await res.json() : null
        if (data?.downloadUrl) setDownloadUrl(data.downloadUrl)
      } catch {
        // Sin conexión: se vuelve a intentar en la siguiente vuelta.
      }
      if (polls >= MAX_POLLS) {
        clearInterval(timer)
        setGaveUp(true)
      }
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [downloadUrl, orderId, orderKey])

  if (!downloadUrl) {
    return (
      <>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          {gaveUp ? 'Tu banco está tardando' : 'Confirmando tu pago…'}
        </h1>
        <p className="text-gray-600 dark:text-gray-300" aria-live="polite">
          {gaveUp ? (
            <>
              En cuanto lo confirme te enviaremos el PDF a <strong>{email}</strong>. Si en una hora no
              lo tienes, escríbenos a {supportEmail} con esta referencia: <strong>{orderId}</strong>
            </>
          ) : (
            'Suele tardar unos segundos. No cierres esta página: aquí aparecerá tu PDF.'
          )}
        </p>
      </>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">¡Pago completado!</h1>
      <p className="text-gray-600 dark:text-gray-300 mb-6">Tu plan ya está listo. Guárdalo ahora.</p>
      <a
        href={downloadUrl}
        rel="nofollow noopener"
        className="inline-flex items-center justify-center bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
      >
        Descargar mi plan (PDF)
      </a>
      <p className="text-gray-500 dark:text-gray-400 text-sm mt-4">
        ¿No se descarga?{' '}
        <a href={`${downloadUrl}&ver=1`} rel="nofollow noopener" className="underline">
          Ábrelo en pantalla
        </a>
      </p>
      <p className="text-gray-500 dark:text-gray-400 text-sm mt-6">
        También te lo enviamos por email a <strong className="break-words">{email}</strong>. Si esa dirección
        está mal o no te llega, escríbenos a {supportEmail} con esta referencia:{' '}
        <strong>{orderId}</strong>
      </p>
    </>
  )
}
