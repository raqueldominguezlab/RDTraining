import type { Metadata } from 'next'
import { downloadHref } from '@/utils/productDelivery'
import { SHOP_EMAIL } from '@/utils/sendProductDeliveryEmail'

export const metadata: Metadata = {
  title: 'Descargar tu PDF – RDTraining',
  robots: { index: false, follow: false },
}

// Página a la que apunta el email de entrega. Los antivirus del correo abren
// los enlaces solos: aquí no gastan descargas, porque el contador solo se toca
// cuando alguien pulsa el botón (app/api/products/download).
export default async function DescargaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams

  return (
    <section className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Tu plan en PDF</h1>

        {token ? (
          <>
            <p className="text-gray-600 dark:text-gray-300 mb-8">
              Descárgalo y guárdalo en tu móvil u ordenador.
            </p>
            <a
              href={downloadHref(token)}
              rel="nofollow noopener"
              className="inline-flex items-center justify-center bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
            >
              Descargar (PDF)
            </a>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-6">
              ¿No se descarga?{' '}
              <a href={downloadHref(token, true)} rel="nofollow noopener" className="underline">
                Ábrelo en pantalla
              </a>
            </p>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-2">
              Si tienes algún problema, escríbenos a {SHOP_EMAIL}
            </p>
          </>
        ) : (
          <p className="text-gray-600 dark:text-gray-300">
            Este enlace está incompleto. Ábrelo tal cual aparece en el email de compra o escríbenos a{' '}
            {SHOP_EMAIL}
          </p>
        )}
      </div>
    </section>
  )
}
