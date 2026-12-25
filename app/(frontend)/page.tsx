import type { Metadata } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import HomeClient from "./_components/HomeClient"
import { hoyEnEspana } from "@/utils/planes"

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const payload = await getPayload({ config })

  try {
    const homeHero: any = await (payload as any).findGlobal({
      slug: 'home-hero',
      locale: 'es',
    })

    const heroImage = typeof homeHero?.heroImage === 'object' && homeHero?.heroImage?.url
      ? homeHero.heroImage
      : null

    return {
      openGraph: {
        ...(heroImage?.url && {
          images: [{
            url: heroImage.url,
            width: heroImage.width || 1200,
            height: heroImage.height || 630,
            alt: 'Raquel Domínguez con la medalla de HYROX',
          }],
        }),
      },
      twitter: {
        ...(heroImage?.url && {
          images: [heroImage.url],
        }),
      },
    }
  } catch {
    return {}
  }
}

export default async function Home() {
  const payload = await getPayload({ config })
  
  // Fetch data for both locales
  const [hero, servicesEs, servicesEn, productsEs, productsEn, aboutSectionEs, aboutSectionEn, galleryEs, galleryEn] = await Promise.all([
    fetchHero(payload),
    fetchServices(payload, 'es'),
    fetchServices(payload, 'en'),
    fetchProducts(payload, 'es'),
    fetchProducts(payload, 'en'),
    fetchAboutSection(payload, 'es'),
    fetchAboutSection(payload, 'en'),
    fetchGallery(payload, 'es'),
    fetchGallery(payload, 'en'),
  ])

  return (
    <HomeClient
      hero={hero}
      hoy={hoyEnEspana()}
      servicesEs={servicesEs}
      servicesEn={servicesEn}
      productsEs={productsEs}
      productsEn={productsEn}
      aboutSectionEs={aboutSectionEs}
      aboutSectionEn={aboutSectionEn}
      galleryEs={galleryEs}
      galleryEn={galleryEn}
    />
  )
}

// Del panel se usa la foto de arriba. El texto y el botón están en HeroClient:
// dicen qué se vende y desde cuánto, con el precio de los planes activos.
async function fetchHero(payload: any) {
  try {
    const homeHero: any = await payload.findGlobal({ slug: 'home-hero', locale: 'es' })
    const media = typeof homeHero?.heroImage === 'object' ? homeHero.heroImage : null
    return { image: media?.url ?? null, isVideo: Boolean(media?.mimeType?.startsWith('video/')) }
  } catch (error) {
    console.error('Error loading Hero data:', error)
    return { image: null, isVideo: false }
  }
}

async function fetchServices(payload: any, locale: 'es' | 'en') {
  try {
    const result = await payload.find({
      collection: 'services',
      where: {
        active: { equals: true },
      },
      sort: 'order',
      locale: locale,
      limit: 100,
    })

    return result.docs.map((service: any) => ({
      id: service.id,
      slug: service.slug,
      title: service.title,
      shortDescription: service.shortDescription,
      icon: service.icon,
      features: (service.features || []).map((f: any) => ({
        feature: f.feature,
        included: f.included !== false,
        id: f.id,
      })),
      price: service.price,
      ctaText: service.ctaText,
      ctaLink: service.ctaLink,
      ctaOpenInNewTab: service.ctaOpenInNewTab,
      featured: service.featured,
      image: service.image?.url ? {
        url: service.image.url,
        alt: service.image.alt || service.title,
      } : undefined,
    }))
  } catch (error) {
    console.error(`Error loading Services for locale ${locale}:`, error)
    return []
  }
}

async function fetchProducts(payload: any, locale: 'es' | 'en') {
  try {
    const result = await payload.find({
      collection: 'products',
      where: {
        active: { equals: true },
      },
      locale: locale,
      limit: 50,
    })

    return result.docs.map((product: any) => ({
      id: product.id,
      slug: product.slug,
      title: product.title,
      shortDescription: product.shortDescription,
      priceCents: product.priceCents,
      image: product.image?.url ? {
        url: product.image.url,
        alt: product.image.alt || product.title,
      } : undefined,
    }))
  } catch (error) {
    console.error(`Error loading Products for locale ${locale}:`, error)
    return []
  }
}

async function fetchAboutSection(payload: any, locale: 'es' | 'en') {
  try {
    const section = await (payload as any).findGlobal({
      slug: 'about-section',
      locale: locale,
    })
    
    return {
      title: section?.title || '',
      subtitle: section?.subtitle || '',
      photo: section?.photo?.url ? {
        url: section.photo.url,
        alt: section.photo.alt || 'Raquel Domínguez',
      } : undefined,
      biography: section?.biography || {},
      philosophyPillars: section?.philosophyPillars || [],
      certifications: section?.certifications || [],
    }
  } catch (error) {
    console.error(`Error loading AboutSection for locale ${locale}:`, error)
    return {
      title: 'Mi Historia',
      subtitle: '',
      photo: undefined,
      biography: {},
      philosophyPillars: [],
      certifications: [],
    }
  }
}

async function fetchGallery(payload: any, locale: 'es' | 'en') {
  const defaults = {
    sectionTitle: undefined as string | undefined,
    images: [] as Array<{ url: string; alt?: string }>,
  }

  try {
    const section = await (payload as any).findGlobal({
      slug: 'gallery',
      locale: locale,
    })

    return {
      sectionTitle: section?.sectionTitle || undefined,
      images: (section?.images || [])
        .map((item: any) => item.image?.url ? { url: item.image.url, alt: item.image.alt } : null)
        .filter(Boolean),
    }
  } catch (error) {
    console.error(`Error loading Gallery for locale ${locale}:`, error)
    return defaults
  }
}
