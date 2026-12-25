import Image from 'next/image'

type GalleryData = {
  sectionTitle?: string
  images: Array<{ url: string; alt?: string }>
}

/** Las fotos se entienden solas: solo llevan título si alguien lo escribe en el panel. */
export default function GalleryClient({ data, locale }: { data: GalleryData; locale: 'es' | 'en' }) {
  if (!data.images || data.images.length === 0) return null

  return (
    <section aria-label={locale === 'es' ? 'Fotos de Raquel en competición' : 'Photos of Raquel competing'} className="bg-white dark:bg-neutral-950">
      <div className="mx-auto max-w-6xl px-6 py-12 md:py-20">
        {data.sectionTitle && (
          <h2 className="mb-6 text-[28px] leading-9 font-bold text-neutral-950 md:text-4xl md:leading-tight dark:text-white">{data.sectionTitle}</h2>
        )}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-4">
          {data.images.map((img) => (
            <div key={img.url} className="relative aspect-2/3 overflow-hidden rounded-xl">
              <Image src={img.url} alt={img.alt || ''} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover object-[50%_30%]" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
