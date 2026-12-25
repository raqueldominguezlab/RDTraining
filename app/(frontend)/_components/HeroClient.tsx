import Image from 'next/image'

type Locale = 'es' | 'en'

const TEXTOS = {
  es: {
    titulo: 'Tu próximo HYROX, en 8 o 12 semanas',
    texto: 'Un plan en PDF con 5 o 6 sesiones por semana, explicadas paso a paso, y un simulacro de carrera.',
    boton: (precio: string) => `Ver los planes, desde ${precio}`,
    foto: 'Raquel Domínguez con la medalla de HYROX delante del marcador de tiempos',
  },
  en: {
    titulo: 'Your next HYROX, in 8 or 12 weeks',
    texto: 'A PDF plan with 5 or 6 sessions a week, explained step by step, and a race simulation.',
    boton: (precio: string) => `See the plans, from ${precio}`,
    foto: 'Raquel Domínguez with her HYROX medal in front of the results board',
  },
} as const

/** Lo primero que se ve: qué se vende, desde cuánto y el botón para elegir. */
export default function HeroClient({
  image,
  isVideo,
  desde,
  locale,
  onLocaleChange,
}: {
  image: string | null
  isVideo: boolean
  /** El precio más bajo, ya escrito: «40 €» */
  desde: string | null
  locale: Locale
  onLocaleChange: (locale: Locale) => void
}) {
  const t = TEXTOS[locale]

  return (
    <section className="relative bg-black text-white md:grid md:min-h-[600px] md:grid-cols-2">
      <div className="absolute inset-x-0 top-0 z-10 mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <p className="text-base font-semibold">RD Training</p>
        <div role="group" aria-label="Idioma / Language" className="-mr-2 flex">
          {(['es', 'en'] as const).map((idioma) => (
            <button
              key={idioma}
              type="button"
              aria-pressed={locale === idioma}
              onClick={() => onLocaleChange(idioma)}
              className={`h-11 cursor-pointer rounded-lg px-2 text-base focus-visible:outline-2 focus-visible:outline-white ${
                locale === idioma
                  ? 'font-semibold text-white underline decoration-2 underline-offset-8'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              {idioma === 'es' ? 'Español' : 'English'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[350px] md:order-2 md:h-auto">
        {image &&
          (isVideo ? (
            <video src={image} autoPlay loop muted playsInline className="h-full w-full object-cover" />
          ) : (
            <Image
              src={image}
              alt={t.foto}
              fill
              priority
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover object-[50%_25%]"
            />
          ))}
        {/* Oscurece solo donde hay texto encima: arriba, el menú; abajo (o a la izquierda), el título */}
        <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/80 to-transparent" />
        <div className="absolute inset-0 bg-linear-to-t from-black to-transparent to-50% md:bg-linear-to-r md:to-30%" />
      </div>

      <div className="relative -mt-14 px-6 pb-10 md:mt-0 md:flex md:flex-col md:items-start md:justify-center md:py-24 md:pr-8 lg:pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
        <h1 className="text-balance text-[32px] leading-10 font-bold tracking-tight md:text-5xl md:leading-[1.15]">{t.titulo}</h1>
        <p className="mt-3 max-w-lg text-base leading-7 text-neutral-200 md:mt-5 md:text-xl md:leading-8">{t.texto}</p>
        {desde && (
          <a
            href="#servicios"
            className="mt-6 flex min-h-13 w-full items-center justify-center rounded-lg bg-accent-600 px-6 py-3 text-center text-base font-semibold text-white hover:bg-accent-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:mt-8 md:w-auto md:px-8"
          >
            {t.boton(desde)}
          </a>
        )}
      </div>
    </section>
  )
}
