import type { Metadata } from 'next'
import Link from 'next/link'
import {
  decodeRedsysParams,
  isRedsysCancelled,
  verifyRedsysSignature,
} from '@/utils/redsysSignature'

export const metadata: Metadata = {
  title: 'Pago no completado – RDTraining',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

type Reason = 'cancelled' | 'denied' | 'unknown'

const t = {
  es: {
    cancelled: {
      title: 'Has cancelado el pago',
      desc: 'No se ha realizado ningún cargo. Puedes volver a intentarlo cuando quieras.',
    },
    denied: {
      title: 'Pago rechazado',
      desc: 'Tu banco o la pasarela no han autorizado el pago y no se ha realizado ningún cargo. Revisa los datos de la tarjeta o prueba con otra.',
    },
    unknown: {
      title: 'Pago no completado',
      desc: 'El pago no se ha completado y no se ha realizado ningún cargo. Puedes volver a intentarlo.',
    },
    help: 'Si el problema persiste, contáctanos.',
    retry: 'Intentar de nuevo',
    services: 'Ver servicios',
    home: 'Volver al inicio',
  },
  en: {
    cancelled: {
      title: 'You cancelled the payment',
      desc: 'You have not been charged. You can try again whenever you like.',
    },
    denied: {
      title: 'Payment declined',
      desc: 'Your bank or the payment gateway did not authorise the payment and you have not been charged. Check your card details or try another card.',
    },
    unknown: {
      title: 'Payment not completed',
      desc: 'The payment was not completed and you have not been charged. You can try again.',
    },
    help: 'If the problem persists, please contact us.',
    retry: 'Try again',
    services: 'See services',
    home: 'Back to home',
  },
} as const

// Redsys redirige aquí (URLKO) y, si el comercio lo tiene activado, añade
// Ds_MerchantParameters/Ds_Signature con el código de respuesta. Con eso
// distinguimos "cancelado por el cliente" (9915) de "rechazado".
export default async function PagoErrorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const get = (k: string) => (typeof params[k] === 'string' ? (params[k] as string) : '')

  const locale = get('locale').startsWith('en') ? 'en' : 'es'
  const servicio = get('servicio').slice(0, 200)
  const tr = t[locale]

  let reason: Reason = 'unknown'
  const merchantParams = get('Ds_MerchantParameters')
  const signature = get('Ds_Signature')
  if (merchantParams && signature && process.env.REDSYS_SECRET_KEY) {
    const decoded = decodeRedsysParams(merchantParams)
    if (decoded && verifyRedsysSignature(decoded.Ds_Order ?? '', merchantParams, signature)) {
      reason = isRedsysCancelled(decoded.Ds_Response) ? 'cancelled' : 'denied'
    }
  }

  const retryHref = servicio
    ? `/pago?servicio=${encodeURIComponent(servicio)}&locale=${locale}`
    : '/#servicios'

  return (
    <section className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8 text-center">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
            reason === 'cancelled' ? 'bg-gray-100 dark:bg-gray-700' : 'bg-red-100 dark:bg-red-900/30'
          }`}
        >
          <svg
            className={`w-8 h-8 ${reason === 'cancelled' ? 'text-gray-500 dark:text-gray-300' : 'text-red-600 dark:text-red-400'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{tr[reason].title}</h1>
        <p className="text-gray-600 dark:text-gray-300 mb-2">{tr[reason].desc}</p>
        {reason !== 'cancelled' && (
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-8">{tr.help}</p>
        )}
        <div className={`flex flex-col gap-3 ${reason === 'cancelled' ? 'mt-6' : ''}`}>
          <Link
            href={retryHref}
            className="inline-flex items-center justify-center bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
          >
            {servicio ? tr.retry : tr.services}
          </Link>
          <Link
            href="/"
            className="inline-block text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 text-sm transition-colors"
          >
            {tr.home}
          </Link>
        </div>
      </div>
    </section>
  )
}
