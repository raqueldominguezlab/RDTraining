import { createRedsysSignature } from '@/utils/redsysSignature'

// Consulta de operaciones de Redsys (manual RS.TE.CEL.MAN.0021): el servicio
// oficial para que el comercio lea sus cobros. Solo lee: no cobra ni devuelve.

const FUC = process.env.REDSYS_FUC ?? ''
const TERMINAL = process.env.REDSYS_TERMINAL ?? '1'
const ES_REAL = process.env.REDSYS_ENVIRONMENT === 'production'
const URL_CONSULTA =
  process.env.REDSYS_QUERY_URL ??
  (ES_REAL
    ? 'https://sis.redsys.es/apl02/services/SerClsWSConsulta'
    : 'https://sis-t.redsys.es:25443/apl02/services/SerClsWSConsulta')

const DIA_MS = 24 * 60 * 60 * 1000
const MAX_DIAS = 14 // Redsys no admite más de 15 días por consulta
const SIN_OPERACIONES = 'XML0024'

export type Operacion = {
  fecha: string
  hora: string
  pedido: string
  centimos: number
  /** 0 = cobro, 3 = devolución. */
  tipo: string
  /** 0000–0100 autorizado, 0900 devolución hecha. */
  respuesta: string
  estado: string
}

export class ErrorRedsys extends Error {}

const campo = (xml: string, nombre: string) =>
  new RegExp(`<${nombre}>([^<]*)</${nombre}>`).exec(xml)?.[1]?.trim() ?? ''

const sinEscapar = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&')

async function consultar(desde: string, hasta: string): Promise<Operacion[]> {
  // Pedido ficticio: solo sirve para calcular la firma.
  const pedido = String(Math.floor(1e9 + Math.random() * 9e9))
  const version =
    '<Version Ds_Version="0.0"><Message><MonitorMasiva>' +
    `<Ds_Order>${pedido}</Ds_Order><Ds_MerchantCode>${FUC}</Ds_MerchantCode><Ds_Terminal>${TERMINAL}</Ds_Terminal>` +
    `<Ds_Fecha_inicio>${desde}-00.00.00.000000</Ds_Fecha_inicio><Ds_Fecha_fin>${hasta}-23.59.59.999999</Ds_Fecha_fin>` +
    '</MonitorMasiva></Message></Version>'
  const mensaje =
    `<Messages>${version}<Signature>${createRedsysSignature(pedido, version)}</Signature>` +
    '<SignatureVersion>HMAC_SHA256_V1</SignatureVersion></Messages>'
  const sobre =
    '<?xml version="1.0"?>\n<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" ' +
    'xmlns:web="http://webservices.apl02.redsys.es"><soapenv:Header/><soapenv:Body><web:consultaOperaciones>' +
    `<cadenaXML><![CDATA[${mensaje}]]></cadenaXML></web:consultaOperaciones></soapenv:Body></soapenv:Envelope>`

  const r = await fetch(URL_CONSULTA, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml;charset=utf-8', Accept: 'text/xml', SOAPAction: 'consultaOperaciones' },
    body: sobre,
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  })
  const xml = sinEscapar(await r.text())
  const error = campo(xml, 'Ds_ErrorCode')
  const respuestas = [...xml.matchAll(/<Response\b[^>]*>([\s\S]*?)<\/Response>/g)].map((m) => m[1]!)
  if (!respuestas.length) {
    if (error === SIN_OPERACIONES) return []
    throw new ErrorRedsys(error || `Redsys ha respondido ${r.status} sin datos`)
  }
  return respuestas.map((x) => ({
    fecha: campo(x, 'Ds_Date'),
    hora: campo(x, 'Ds_Hour'),
    pedido: campo(x, 'Ds_Order'),
    centimos: Number(campo(x, 'Ds_Amount') || 0),
    tipo: campo(x, 'Ds_TransactionType'),
    respuesta: campo(x, 'Ds_Response'),
    estado: campo(x, 'Ds_State'),
  }))
}

/** Todas las operaciones entre dos días (AAAA-MM-DD), los dos incluidos. */
export async function operacionesEntre(desde: string, hasta: string): Promise<Operacion[]> {
  if (!FUC || !process.env.REDSYS_SECRET_KEY) throw new ErrorRedsys('Faltan los datos del TPV')
  const dia = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  const fin = Date.parse(hasta)
  const todas: Operacion[] = []
  for (let a = Date.parse(desde); a <= fin; a += MAX_DIAS * DIA_MS) {
    todas.push(...(await consultar(dia(a), dia(Math.min(fin, a + (MAX_DIAS - 1) * DIA_MS)))))
  }
  return todas.sort((x, y) => `${x.fecha} ${x.hora}`.localeCompare(`${y.fecha} ${y.hora}`))
}
