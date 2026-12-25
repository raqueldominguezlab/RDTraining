import Image from 'next/image'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { baseRichTextConverters } from '@/utils/richTextConverters'

type AboutData = {
  title: string
  subtitle: string
  photo?: { url: string; alt: string }
  biography: SerializedEditorState
  philosophyPillars: Array<{ icon: string; title: string; description: string }>
  certifications: Array<{ name: string; year?: number }>
}

/**
 * En el panel, el título de esta parte es la primera frase del texto («Esto es lo
 * que te llevas dentro:»). Se saca de ahí para que se lea como título.
 */
function separarTitulo(biografia: SerializedEditorState) {
  const root = biografia?.root as any
  const primero = root?.children?.[0]
  const frase: string = (primero?.children ?? []).map((n: any) => n.text ?? '').join('').trim()
  if (primero?.type !== 'paragraph' || !frase.endsWith(':')) return { titulo: '', texto: biografia }
  return {
    titulo: frase.slice(0, -1),
    texto: { ...biografia, root: { ...root, children: root.children.slice(1) } } as SerializedEditorState,
  }
}

export default function AboutClient({ aboutData }: { aboutData: AboutData }) {
  const { titulo, texto } = aboutData.title
    ? { titulo: aboutData.title, texto: aboutData.biography }
    : separarTitulo(aboutData.biography)

  return (
    <section className="bg-neutral-100 dark:bg-neutral-900">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 md:grid-cols-2 md:items-center md:gap-16 md:py-20">
        <div>
          {titulo && (
            <h2 className="text-[28px] leading-9 font-bold text-balance text-neutral-950 md:text-4xl md:leading-tight dark:text-white">
              {titulo}
            </h2>
          )}
          <div className="mt-4 space-y-4 text-base leading-7 [&_p]:text-left! text-neutral-800 md:text-lg md:leading-8 dark:text-neutral-200">
            {texto?.root && <RichText data={texto} converters={baseRichTextConverters} />}
          </div>
        </div>
        {aboutData.photo?.url && (
          <div className="relative aspect-4/5 w-full overflow-hidden rounded-xl md:max-w-md md:justify-self-end">
            <Image
              src={aboutData.photo.url}
              alt="Raquel Domínguez, entrenadora de HYROX"
              fill
              sizes="(min-width: 768px) 28rem, 100vw"
              className="object-cover object-top"
            />
          </div>
        )}
      </div>
    </section>
  )
}
