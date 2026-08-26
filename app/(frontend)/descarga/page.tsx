import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Descargar tu PDF – RDTraining',
  robots: { index: false, follow: false },
}

// Página intermedia a la que apunta el email de entrega. No consume descargas:
// los escáneres de enlaces del correo abren esta página, no el archivo. El
// contador solo se toca cuando alguien pulsa el botón, que va a
// app/api/products/download.
export default async function DescargaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams

  return (
    <section className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Tu descarga</h1>

        {token ? (
          <>
            <p className="text-gray-600 dark:text-gray-300 mb-8">
              Pulsa el botón para descargar tu PDF. Si la descarga no arranca, vuelve a esta
              página desde el email y púlsalo de nuevo.
            </p>
            <a
              href={`/api/products/download?token=${encodeURIComponent(token)}`}
              rel="nofollow noopener"
              className="inline-flex items-center justify-center bg-accent-500 hover:bg-accent-600 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
            >
              Descargar (PDF)
            </a>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-8">
              ¿Algún problema? Responde al email de compra y te ayudamos.
            </p>
          </>
        ) : (
          <p className="text-gray-600 dark:text-gray-300">
            Enlace no válido. Abre el enlace tal cual aparece en el email de compra, o responde a
            ese email y te enviamos uno nuevo.
          </p>
        )}
      </div>
    </section>
  )
}
