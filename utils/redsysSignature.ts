import { createCipheriv, createHmac, randomInt } from 'crypto'

// Firma Redsys (HMAC_SHA256_V1) compartida por el pago de planes
// (app/api/payment/*) y el de productos de pago único (app/api/products/*).

const SECRET_KEY = process.env.REDSYS_SECRET_KEY ?? ''

export function encrypt3DES(data: string, key: Buffer): Buffer {
  const iv = Buffer.alloc(8, 0)
  const messageBuf = Buffer.from(data, 'utf8')
  // Zero-pad to 8-byte block boundary (Redsys requires zero-padding, NOT PKCS#7)
  const paddedLen = Math.ceil(messageBuf.length / 8) * 8
  const paddedBuf = Buffer.alloc(paddedLen, 0)
  messageBuf.copy(paddedBuf)
  const cipher = createCipheriv('des-ede3-cbc', key, iv)
  cipher.setAutoPadding(false)
  return Buffer.concat([cipher.update(paddedBuf), cipher.final()])
}

export function createRedsysSignature(orderNumber: string, merchantParamsB64: string): string {
  const keyDecoded = Buffer.from(SECRET_KEY, 'base64')
  const diversifiedKey = encrypt3DES(orderNumber, keyDecoded)
  const hmac = createHmac('sha256', diversifiedKey)
  hmac.update(merchantParamsB64)
  return hmac.digest('base64')
}

export function verifyRedsysSignature(
  orderNumber: string,
  merchantParamsB64: string,
  signatureReceived: string
): boolean {
  const keyDecoded = Buffer.from(SECRET_KEY, 'base64')
  const diversifiedKey = encrypt3DES(orderNumber, keyDecoded)
  const hmac = createHmac('sha256', diversifiedKey)
  hmac.update(merchantParamsB64)
  const expected = hmac.digest('base64')

  // Redsys uses URL-safe base64 in notifications — normalize both before comparing
  const normalize = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return normalize(expected) === normalize(signatureReceived)
}

export function redsysGatewayUrl(): string {
  const isProd = process.env.REDSYS_ENVIRONMENT === 'production'
  return isProd
    ? 'https://sis.redsys.es/sis/realizarPago'
    : 'https://sis-t.redsys.es:25443/sis/realizarPago'
}

/**
 * Número de pedido válido para Redsys: 12 caracteres, los 4 primeros
 * numéricos (MMDD) + 8 alfanuméricos aleatorios. Mismo formato que ya usa
 * generateOrderNumber() en app/(frontend)/pago/PagoContent.tsx.
 */
export function generateProductOrderNumber(marca = ''): string {
  const now = new Date()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const random = Array.from(
    { length: 8 - marca.length },
    () => chars[randomInt(chars.length)]
  ).join('')
  return `${mm}${dd}${marca}${random}`
}

/** Decodifica Ds_MerchantParameters (Redsys puede usar base64 normal o URL-safe). */
export function decodeRedsysParams(merchantParamsB64: string): Record<string, string> | null {
  try {
    const normalized = merchantParamsB64.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'))
  } catch {
    return null
  }
}

/** Ds_Response 0000–0099 = pago autorizado. */
export function isRedsysApproved(dsResponse: string | undefined): boolean {
  const code = Number(dsResponse ?? 9999)
  return Number.isFinite(code) && code >= 0 && code <= 99
}

/** 9915 = el titular canceló el pago en la página de Redsys. */
export function isRedsysCancelled(dsResponse: string | undefined): boolean {
  return Number(dsResponse) === 9915
}
