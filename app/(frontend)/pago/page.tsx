import type { Metadata } from 'next'
import PagoContent from './PagoContent'
import { getCheckoutService, formatEuros, periodLabel } from '@/utils/servicePricing'

export const metadata: Metadata = {
  title: 'Completar pago | RDTraining',
  description: 'Completa el pago de tu servicio de entrenamiento personalizado con RDTraining.',
  robots: { index: false, follow: false },
}

// El precio se lee del servicio en Payload. El parámetro `amount` de la URL
// (enlaces antiguos) se ignora por completo.
export const dynamic = 'force-dynamic'

export default async function PagoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const servicio = typeof params.servicio === 'string' ? params.servicio : ''
  const localeParam = typeof params.locale === 'string' ? params.locale : undefined
  const locale = localeParam === 'en' ? 'en' : 'es'

  let service = null
  try {
    service = servicio ? await getCheckoutService(servicio, locale) : null
  } catch (error) {
    console.error('[Pago] Error cargando servicio:', error)
  }

  return (
    <PagoContent
      requestedService={servicio}
      localeParam={localeParam === 'en' || localeParam === 'es' ? localeParam : null}
      service={
        service
          ? {
              slug: service.slug,
              title: service.title,
              amountFormatted: formatEuros(service.amountCents, locale),
              period: periodLabel(service.period, locale),
            }
          : null
      }
    />
  )
}
