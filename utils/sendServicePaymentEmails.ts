import { Resend } from 'resend'
import { escapeHtml, formatEuros, mailLink, type BuyerData } from '@/utils/servicePricing'

const resend = new Resend(process.env.RESEND_API_KEY)

interface ServicePaymentEmailParams {
  orderId: string
  buyer: BuyerData
  serviceTitle: string
  paidCents: number
  expectedCents: number | null
  authCode?: string
  payMethod?: string
}

/**
 * Se llama SOLO desde la notificación firmada de Redsys
 * (app/api/payment/notification). Es la confirmación real de un pago:
 * 1. Aviso a info@rdtraining.es con quién ha pagado, qué y cuánto.
 * 2. Confirmación al cliente.
 */
export async function sendServicePaymentEmails({
  orderId,
  buyer,
  serviceTitle,
  paidCents,
  expectedCents,
  authCode,
  payMethod,
}: ServicePaymentEmailParams): Promise<{ success: boolean; error?: string }> {
  const emailFrom = process.env.CONTACT_EMAIL_FROM || 'noreply@rdtraining.es'
  const emailTo = process.env.CONTACT_EMAIL_TO || 'info@rdtraining.es'

  const name = escapeHtml(buyer.n)
  const phone = buyer.p ? escapeHtml(buyer.p) : ''
  const title = escapeHtml(serviceTitle)
  const paid = formatEuros(paidCents, 'es')
  const amountMismatch = expectedCents !== null && expectedCents !== paidCents

  const isEn = buyer.l === 'en'
  const paidClient = formatEuros(paidCents, buyer.l)

  try {
    const [admin, client] = await Promise.all([
      resend.emails.send({
        from: emailFrom,
        to: emailTo,
        // Nunca la dirección del cliente: con un Gmail, el aviso cae en spam.
        replyTo: emailTo,
        subject: `✅ Pago confirmado ${paid} – ${serviceTitle} – ${buyer.n}`,
        html: `
          <div style="font-family:sans-serif;max-width:560px">
            <h2>Pago confirmado por Redsys</h2>
            <p>Este aviso solo se envía cuando Redsys confirma el cobro con su
            notificación firmada, así que puedes dar de alta al cliente.</p>
            <p><strong>Pedido:</strong> ${escapeHtml(orderId)}</p>
            <p><strong>Servicio:</strong> ${title}</p>
            <p><strong>Importe cobrado:</strong> ${paid}</p>${amountMismatch ? `
            <p style="color:#b91c1c"><strong>Atención:</strong> el precio actual del servicio es
            ${formatEuros(expectedCents as number, 'es')}. Revisa este cobro.</p>` : ''}
            <p><strong>Nombre:</strong> ${name}</p>
            <p><strong>Email:</strong> ${mailLink(buyer.e)}</p>${phone ? `
            <p><strong>Teléfono:</strong> ${phone}</p>` : ''}${authCode ? `
            <p><strong>Código de autorización:</strong> ${escapeHtml(authCode)}</p>` : ''}${payMethod ? `
            <p><strong>Método:</strong> ${escapeHtml(payMethod)}</p>` : ''}
            <hr>
            <p style="font-size:12px;color:#666">Para escribir al cliente, toca su email.
            Pago único: no se renueva automáticamente.
            ${new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}</p>
          </div>
        `,
      }),
      buyer.e.toLowerCase() === emailTo.toLowerCase()
        ? Promise.resolve({ data: null, error: null })
        : resend.emails.send({
        from: emailFrom,
        to: buyer.e,
        replyTo: emailTo,
        subject: isEn
          ? `Payment confirmed – ${serviceTitle} – RD Training`
          : `Pago confirmado – ${serviceTitle} – RD Training`,
        html: isEn
          ? `
          <div style="font-family:sans-serif;max-width:520px">
            <h2>Payment confirmed!</h2>
            <p>Hi ${name},</p>
            <p>We have received your payment of <strong>${paidClient}</strong> for
            <strong>${title}</strong>. We will get in touch with you very soon to get started.</p>
            <p>Order reference: <strong>${escapeHtml(orderId)}</strong></p>
            <p style="color:#666;font-size:13px">This is a one-off payment and will not renew
            automatically. If you have any questions, just reply to this email.</p>
          </div>`
          : `
          <div style="font-family:sans-serif;max-width:520px">
            <h2>¡Pago confirmado!</h2>
            <p>Hola ${name},</p>
            <p>Hemos recibido tu pago de <strong>${paidClient}</strong> por
            <strong>${title}</strong>. Nos pondremos en contacto contigo muy pronto para empezar.</p>
            <p>Referencia del pedido: <strong>${escapeHtml(orderId)}</strong></p>
            <p style="color:#666;font-size:13px">Es un pago único y no se renueva automáticamente.
            Si tienes cualquier duda, responde a este email.</p>
          </div>`,
      }),
    ])

    if (admin.error) return { success: false, error: admin.error.message }
    if (client.error) {
      // El aviso a Raquel sí ha llegado; no forzamos un reintento de Redsys
      // (duplicaría el aviso) por un fallo solo en el email al cliente.
      console.error('[Payment Notification] Error en email al cliente:', client.error.message)
    }
    return { success: true }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Error desconocido' }
  }
}
