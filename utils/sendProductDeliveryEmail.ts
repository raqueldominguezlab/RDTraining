import { Resend } from 'resend'
import { escapeHtml, formatEuros } from '@/utils/servicePricing'

const resend = new Resend(process.env.RESEND_API_KEY)

type EmailResult = { success: boolean; error?: string }
type EmailPayload = Parameters<typeof resend.emails.send>[0]

// Buzón de verdad para respuestas, ayuda y avisos de venta. La dirección desde la
// que salen los PDF no recibe correo: a quien contestaba le rebotaba.
export const SHOP_EMAIL = 'info@rdtraining.es'

const RETRY_WAITS_MS = [1000, 3000]

/**
 * Envía con hasta tres intentos. `idempotencyKey` hace que Resend mande un solo
 * email aunque el pedido se procese dos veces o se repita un intento.
 */
async function sendWithRetry(email: EmailPayload, idempotencyKey: string): Promise<EmailResult> {
  let lastError = 'Error desconocido'
  for (let attempt = 0; attempt <= RETRY_WAITS_MS.length; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, RETRY_WAITS_MS[attempt - 1]))
    try {
      const { error } = await resend.emails.send(email, { idempotencyKey })
      if (!error) return { success: true }
      lastError = error.message
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError
    }
  }
  return { success: false, error: lastError }
}

interface SendDeliveryEmailParams {
  to: string
  productTitle: string
  subject?: string | null
  introText?: string | null
  downloadUrl: string
  orderId: string
}

/** Email de entrega del PDF al cliente, tras confirmar el pago. */
export function sendProductDeliveryEmail({
  to,
  productTitle,
  subject,
  introText,
  downloadUrl,
  orderId,
}: SendDeliveryEmailParams): Promise<EmailResult> {
  return sendWithRetry(
    {
      from: process.env.PRODUCT_EMAIL_FROM || process.env.CONTACT_EMAIL_FROM || 'noreply@rdtraining.es',
      to,
      replyTo: SHOP_EMAIL,
      subject: subject || `Tu descarga: ${productTitle}`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
          <h2>¡Pago confirmado!</h2>
          <p>${introText || `Gracias por tu compra de "${productTitle}".`}</p>
          <p style="margin:28px 0">
            <a href="${downloadUrl}"
               style="background:#111;color:#fff;padding:14px 24px;
                      text-decoration:none;border-radius:6px;display:inline-block">
              Descargar (PDF)
            </a>
          </p>
          <p style="color:#666;font-size:13px">El enlace es personal y funciona durante seis meses.
          Referencia del pedido: ${orderId}.</p>
          <p style="color:#666;font-size:13px">Si tienes cualquier problema, responde a este email.</p>
        </div>
      `,
    },
    `entrega-${orderId}`
  )
}

// Las cuatro letras que siguen a la fecha en el número de pedido.
const SALE_ORIGINS: Record<string, string> = {
  CLIE: 'el correo a antiguos clientes',
  TEST: 'el correo del test HYROX',
}

interface SaleNoticeParams {
  buyerEmail: string
  productTitle: string
  amountCents: number
  method: string
  downloadUrl: string
  orderId: string
  deliveryError: string | null
}

/**
 * Aviso de cada venta a info@: con él se ve enseguida un email mal escrito o un
 * envío fallido, y el enlace se le puede pasar al cliente por otro lado.
 */
export function sendProductSaleNotice({
  buyerEmail,
  productTitle,
  amountCents,
  method,
  downloadUrl,
  orderId,
  deliveryError,
}: SaleNoticeParams): Promise<EmailResult> {
  const paid = formatEuros(amountCents, 'es')
  const origin = SALE_ORIGINS[orderId.slice(4, 8)]
  return sendWithRetry(
    {
      from: process.env.CONTACT_EMAIL_FROM || 'noreply@rdtraining.es',
      to: SHOP_EMAIL,
      // Si la dirección no vale, tampoco valdría aquí y se perdería el aviso.
      ...(deliveryError ? {} : { replyTo: buyerEmail }),
      subject: `${deliveryError ? '⚠️ Venta SIN entregar por email' : '✅ Venta'}: ${productTitle} – ${paid}`,
      html: `
        <div style="font-family:sans-serif;max-width:560px">
          <h2>Venta confirmada por Redsys</h2>${deliveryError ? `
          <p style="color:#b91c1c"><strong>El email con el PDF no ha salido.</strong> Pásale tú el
          enlace de abajo. Error: ${escapeHtml(deliveryError)}</p>` : `
          <p>Le hemos enviado el PDF por email. Si te dice que no le llega, comprueba que su
          dirección esté bien escrita y pásale el enlace de abajo.</p>`}
          <p><strong>Plan:</strong> ${escapeHtml(productTitle)}</p>
          <p><strong>Importe:</strong> ${paid} (${escapeHtml(method)})</p>
          <p><strong>Email del cliente:</strong> ${escapeHtml(buyerEmail)}</p>
          <p><strong>Pedido:</strong> ${escapeHtml(orderId)}</p>${origin ? `
          <p><strong>Viene de:</strong> ${origin}</p>` : ''}
          <p><strong>Enlace de descarga del cliente:</strong><br>
          <a href="${downloadUrl}">${downloadUrl}</a></p>
        </div>
      `,
    },
    `venta-${orderId}-${deliveryError ? 'sin-email' : 'ok'}`
  )
}
