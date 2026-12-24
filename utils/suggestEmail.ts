// Direcciones mal escritas al comprar (gmail.con, gnail.com…). El PDF se envía a
// esa dirección, así que conviene avisar antes de pagar.

const COMMON_DOMAINS = [
  'gmail.com',
  'hotmail.com',
  'hotmail.es',
  'outlook.com',
  'outlook.es',
  'icloud.com',
  'yahoo.com',
  'yahoo.es',
  'live.com',
  'msn.com',
]

// Dominios de verdad que se parecen a uno de los de arriba.
const REAL_LOOKALIKES = ['mail.com', 'gmx.com', 'gmx.es', 'ymail.com', 'me.com', 'mac.com']
// hotmail.it, yahoo.co.uk, outlook.com.br…
const COUNTRY_VERSION = /^(hotmail|outlook|yahoo|live)\.(com?\.)?[a-z]{2}$/

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

/** Dirección que quizá quería escribir el cliente, o null si parece correcta. */
export function suggestEmail(email: string): string | null {
  const clean = email.trim().toLowerCase()
  const at = clean.lastIndexOf('@')
  const user = clean.slice(0, at)
  const domain = clean.slice(at + 1)
  if (
    at < 1 ||
    !domain ||
    COMMON_DOMAINS.includes(domain) ||
    REAL_LOOKALIKES.includes(domain) ||
    COUNTRY_VERSION.test(domain)
  ) {
    return null
  }
  // Gmail solo existe con .com
  if (domain.startsWith('gmail.')) return `${user}@gmail.com`

  const best = COMMON_DOMAINS.map((d) => ({ d, n: editDistance(domain, d) })).sort(
    (x, y) => x.n - y.n
  )[0]
  if (best.n <= 2) return `${user}@${best.d}`

  // Cualquier otro dominio con el final cambiado: empresa.con, empresa.comn…
  const fixed = domain.replace(/\.(con|cmo|vom|xom|comn|come|comm|coom)$/, '.com')
  return fixed === domain ? null : `${user}@${fixed}`
}
