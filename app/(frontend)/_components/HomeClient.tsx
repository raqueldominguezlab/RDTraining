'use client'

import { useState, useEffect } from 'react'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import HeroClient from './HeroClient'
import AboutSection from './AboutSection'
import ServicesClient from './ServicesClient'
import ComprarPlan, { enEuros, type Product } from './ComprarPlan'
import GalleryClient from './GalleryClient'

type HeroData = {
  image: string | null
  isVideo: boolean
}

type Service = {
  id: string
  slug?: string
  title: string
  shortDescription: string
  icon: string
  features: Array<{ feature: string; included?: boolean; id?: string }>
  price?: {
    amount?: number
    currency?: string
    period?: string
    customText?: string
  }
  ctaText?: string
  ctaLink?: string
  featured?: boolean
  image?: {
    url: string
    alt?: string
  }
}

type HomeClientProps = {
  hero: HeroData
  /** El día de hoy en España, para decir cuándo se acaba cada plan */
  hoy: string
  servicesEs: Service[]
  servicesEn: Service[]
  productsEs: Product[]
  productsEn: Product[]
  aboutSectionEs: {
    title: string
    subtitle: string
    photo?: { url: string; alt: string }
    biography: SerializedEditorState
    philosophyPillars: Array<{ icon: string; title: string; description: string }>
    certifications: Array<{ name: string; year?: number }>
  }
  aboutSectionEn: {
    title: string
    subtitle: string
    photo?: { url: string; alt: string }
    biography: SerializedEditorState
    philosophyPillars: Array<{ icon: string; title: string; description: string }>
    certifications: Array<{ name: string; year?: number }>
  }
  galleryEs: {
    sectionTitle?: string
    images: Array<{ url: string; alt?: string }>
  }
  galleryEn: {
    sectionTitle?: string
    images: Array<{ url: string; alt?: string }>
  }
}

export default function HomeClient({
  hero,
  hoy,
  servicesEs,
  servicesEn,
  productsEs,
  productsEn,
  aboutSectionEs,
  aboutSectionEn,
  galleryEs,
  galleryEn,
}: HomeClientProps) {
  const [locale, setLocale] = useState<'es' | 'en'>('es')

  useEffect(() => {
    const stored = localStorage.getItem('locale')
    if (stored === 'en' || stored === 'es') setLocale(stored)
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const handleLocaleChange = (newLocale: 'es' | 'en') => {
    setLocale(newLocale)
    localStorage.setItem('locale', newLocale)
  }

  const products = locale === 'es' ? productsEs : productsEn
  const desde = products.length ? enEuros(Math.min(...products.map((p) => p.priceCents)), locale) : null

  return (
    <div className="w-full">
      <HeroClient image={hero.image} isVideo={hero.isVideo} desde={desde} locale={locale} onLocaleChange={handleLocaleChange} />
      <section id="servicios" className="bg-white dark:bg-neutral-950">
        {products.length > 0 ? (
          <ComprarPlan products={products} locale={locale} hoy={hoy} />
        ) : (
          <p className="px-6 py-16 text-center text-base text-neutral-700 dark:text-neutral-300">
            {locale === 'es'
              ? 'Ahora mismo no hay planes a la venta. Escríbeme a info@rdtraining.es y te aviso cuando vuelvan.'
              : 'There are no plans for sale right now. Email me at info@rdtraining.es and I will let you know when they are back.'}
          </p>
        )}
      </section>
      <ServicesClient services={locale === 'es' ? servicesEs : servicesEn} locale={locale} />
      <AboutSection aboutData={locale === 'es' ? aboutSectionEs : aboutSectionEn} />
      <GalleryClient data={locale === 'es' ? galleryEs : galleryEn} locale={locale} />
    </div>
  )
}
