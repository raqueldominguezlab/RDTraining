'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'

type Status = 'idle' | 'loading' | 'error'

type ServiceInfo = {
  slug: string
  title: string
  amountFormatted: string
  period: string
}

const t = {
  es: {
    back: 'Volver a servicios',
    title: 'Pago seguro',
    subtitle: 'Serás redirigido a la pasarela segura de Santander para completar el pago',
    serviceLabel: 'Servicio',
    amountLabel: 'Total a pagar',
    covers: (p: string) => `Este pago cubre ${p}.`,
    oneOff: 'Es un pago único: no se renueva ni se cobra automáticamente.',
    yourDetails: 'Tus datos',
    nombreLabel: 'Nombre y apellidos',
    nombrePlaceholder: 'Tu nombre',
    emailLabel: 'Email',
    emailPlaceholder: 'tu@email.com',
    emailHelp: 'Te enviaremos aquí la confirmación del pago.',
    telefonoLabel: 'Teléfono',
    telefonoPlaceholder: '600 000 000',
    optional: '(opcional)',
    termsPrefix: 'He leído y acepto los ',
    termsLink: 'términos y condiciones',
    termsSuffix: ' y la política de privacidad',
    payButton: 'Pagar',
    loading: 'Redirigiendo a pasarela de pago...',
    errorTitle: 'Error al iniciar el pago',
    errorDesc: 'No hemos podido conectar con la pasarela de pago. Inténtalo de nuevo.',
    retryButton: 'Intentar de nuevo',
    securePayment: 'Pago seguro con',
    noAmountDesc: 'Este servicio requiere consulta previa. Contáctanos para conocer el precio exacto.',
    contactButton: 'Contactar',
    errors: {
      invalid_name: 'Escribe tu nombre.',
      invalid_email: 'Revisa el email: no parece válido.',
      invalid_phone: 'Revisa el teléfono: no parece válido.',
      terms_required: 'Tienes que aceptar los términos y condiciones para continuar.',
      service_not_available: 'Este servicio ya no está disponible para pago online. Contáctanos.',
    } as Record<string, string>,
  },
  en: {
    back: 'Back to services',
    title: 'Secure payment',
    subtitle: 'You will be redirected to the secure Santander payment gateway',
    serviceLabel: 'Service',
    amountLabel: 'Total to pay',
    covers: (p: string) => `This payment covers ${p}.`,
    oneOff: 'It is a one-off payment: it does not renew or charge you automatically.',
    yourDetails: 'Your details',
    nombreLabel: 'Full name',
    nombrePlaceholder: 'Your name',
    emailLabel: 'Email',
    emailPlaceholder: 'you@email.com',
    emailHelp: 'We will send your payment confirmation here.',
    telefonoLabel: 'Phone',
    telefonoPlaceholder: '+34 600 000 000',
    optional: '(optional)',
    termsPrefix: 'I have read and accept the ',
    termsLink: 'terms and conditions',
    termsSuffix: ' and the privacy policy',
    payButton: 'Pay',
    loading: 'Redirecting to payment gateway...',
    errorTitle: 'Error starting payment',
    errorDesc: "We couldn't connect to the payment gateway. Please try again.",
    retryButton: 'Try again',
    securePayment: 'Secure payment with',
    noAmountDesc: 'This service requires prior consultation. Contact us for the exact price.',
    contactButton: 'Contact us',
    errors: {
      invalid_name: 'Please enter your name.',
      invalid_email: 'Please check your email address.',
      invalid_phone: 'Please check your phone number.',
      terms_required: 'You need to accept the terms and conditions to continue.',
      service_not_available: 'This service is no longer available for online payment. Please contact us.',
    } as Record<string, string>,
  },
} as const

const inputClass =
  'w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-accent-500 focus:border-transparent transition-colors'

export default function PagoContent({
  service,
  requestedService,
  localeParam,
}: {
  service: ServiceInfo | null
  requestedService: string
  localeParam: 'es' | 'en' | null
}) {
  const [locale] = useState<'es' | 'en'>(() => {
    if (localeParam) return localeParam
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('locale')
      if (stored === 'en' || stored === 'es') return stored
    }
    return 'es'
  })
  const tr = t[locale]

  const [status, setStatus] = useState<Status>('idle')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [form, setForm] = useState({ nombre: '', email: '', telefono: '' })
  const [acceptTerms, setAcceptTerms] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handlePay = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!service) return
      setFieldError(null)
      if (!acceptTerms) {
        setFieldError(tr.errors.terms_required)
        return
      }
      setStatus('loading')

      try {
        const res = await fetch('/api/payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            servicio: service.slug,
            nombre: form.nombre,
            email: form.email,
            telefono: form.telefono || undefined,
            acceptTerms,
            locale,
          }),
        })

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string }
          const msg = data.error ? tr.errors[data.error] : undefined
          if (msg) {
            setFieldError(msg)
            setStatus('idle')
          } else {
            setStatus('error')
          }
          return
        }

        const data = (await res.json()) as {
          redsysUrl: string
          Ds_SignatureVersion: string
          Ds_MerchantParameters: string
          Ds_Signature: string
        }

        // Formulario oculto que redirige a Redsys
        const redirectForm = document.createElement('form')
        redirectForm.method = 'POST'
        redirectForm.action = data.redsysUrl

        const fields: Record<string, string> = {
          Ds_SignatureVersion:   data.Ds_SignatureVersion,
          Ds_MerchantParameters: data.Ds_MerchantParameters,
          Ds_Signature:          data.Ds_Signature,
        }

        for (const [name, value] of Object.entries(fields)) {
          const input = document.createElement('input')
          input.type  = 'hidden'
          input.name  = name
          input.value = value
          redirectForm.appendChild(input)
        }

        document.body.appendChild(redirectForm)
        redirectForm.submit()
      } catch {
        setStatus('error')
      }
    },
    [service, form, acceptTerms, locale, tr],
  )

  return (
    <section className="min-h-screen bg-gray-50 dark:bg-gray-900 px-4 py-16">
      <div className="max-w-lg mx-auto">
        <Link
          href="/#servicios"
          className="inline-flex items-center text-accent-500 hover:text-accent-600 mb-8 transition-colors"
        >
          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {tr.back}
        </Link>

        {/* ── ERROR ───────────────────────────────────────────────── */}
        {status === 'error' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8 text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{tr.errorTitle}</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-8">{tr.errorDesc}</p>
            <button
              onClick={() => setStatus('idle')}
              className="inline-flex items-center justify-center bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
            >
              {tr.retryButton}
            </button>
          </div>
        )}

        {/* ── PAYMENT FORM (idle + loading) ─────────────────────────── */}
        {(status === 'idle' || status === 'loading') && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-accent-500 to-accent-600 px-8 py-6 text-white">
              <h1 className="text-2xl font-bold mb-1">{tr.title}</h1>
              <p className="text-white/80 text-sm">{tr.subtitle}</p>
            </div>

            <div className="p-8 space-y-6">
              {/* Resumen del servicio y precio (precio calculado en el servidor) */}
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 space-y-2">
                {(service?.title || requestedService) && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500 dark:text-gray-400">{tr.serviceLabel}</span>
                    <span className="font-semibold text-gray-900 dark:text-white truncate ml-4 max-w-[60%] text-right">
                      {service?.title || requestedService}
                    </span>
                  </div>
                )}
                {service ? (
                  <>
                    <div className="flex justify-between items-center border-t border-gray-200 dark:border-gray-600 pt-2">
                      <span className="font-semibold text-gray-700 dark:text-gray-200">{tr.amountLabel}</span>
                      <span className="text-2xl font-bold text-accent-500">{service.amountFormatted}</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 pt-1">
                      {service.period ? `${tr.covers(service.period)} ` : ''}
                      {tr.oneOff}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-gray-500 dark:text-gray-400">{tr.noAmountDesc}</p>
                )}
              </div>

              {service && (
                <form onSubmit={handlePay} className="space-y-4" noValidate={false}>
                  <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 uppercase tracking-wide">
                    {tr.yourDetails}
                  </h2>

                  <div>
                    <label htmlFor="nombre" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {tr.nombreLabel} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="nombre"
                      name="nombre"
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={100}
                      value={form.nombre}
                      onChange={handleChange}
                      placeholder={tr.nombrePlaceholder}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {tr.emailLabel} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={form.email}
                      onChange={handleChange}
                      placeholder={tr.emailPlaceholder}
                      className={inputClass}
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{tr.emailHelp}</p>
                  </div>

                  <div>
                    <label htmlFor="telefono" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {tr.telefonoLabel} <span className="text-gray-400 font-normal">{tr.optional}</span>
                    </label>
                    <input
                      id="telefono"
                      name="telefono"
                      type="tel"
                      autoComplete="tel"
                      maxLength={20}
                      value={form.telefono}
                      onChange={handleChange}
                      placeholder={tr.telefonoPlaceholder}
                      className={inputClass}
                    />
                  </div>

                  <label className="flex items-start gap-3 text-sm text-gray-600 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={e => setAcceptTerms(e.target.checked)}
                      required
                      className="mt-1 h-4 w-4 rounded border-gray-300 text-accent-500 focus:ring-accent-500"
                    />
                    <span>
                      {tr.termsPrefix}
                      <Link href="/terminos-y-condiciones" target="_blank" className="text-accent-500 underline hover:text-accent-600">
                        {tr.termsLink}
                      </Link>
                      {tr.termsSuffix} <span className="text-red-500">*</span>
                    </span>
                  </label>

                  {fieldError && (
                    <p role="alert" className="text-sm text-red-600 dark:text-red-400">{fieldError}</p>
                  )}

                  {status === 'idle' && (
                    <button
                      type="submit"
                      className="w-full bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors text-lg"
                    >
                      {tr.payButton} {service.amountFormatted}
                    </button>
                  )}

                  {status === 'loading' && (
                    <div className="flex items-center justify-center gap-3 py-3">
                      <svg className="w-5 h-5 animate-spin text-accent-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      <span className="text-sm text-gray-500">{tr.loading}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
                    <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                    {tr.securePayment} Redsys / Santander
                  </div>
                </form>
              )}

              {!service && (
                <Link
                  href={`/contacto${requestedService ? `?servicio=${encodeURIComponent(requestedService)}&locale=${locale}` : ''}`}
                  className="block w-full text-center bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  {tr.contactButton}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
