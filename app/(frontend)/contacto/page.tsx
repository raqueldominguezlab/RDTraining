import type { Metadata } from 'next'
import { Suspense } from 'react'
import ContactContent from './ContactContent'

export const metadata: Metadata = {
  title: 'Contacto',
  description: 'Escribe a Raquel Domínguez para preparar tu próximo HYROX.',
  openGraph: {
    title: 'Contacto | RD Training',
    description: 'Escribe a Raquel Domínguez para preparar tu próximo HYROX.',
  },
  twitter: {
    title: 'Contacto | RD Training',
    description: 'Escribe a Raquel Domínguez para preparar tu próximo HYROX.',
  },
}

export default function ContactoPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent-500" />
      </div>
    }>
      <ContactContent />
    </Suspense>
  )
}
