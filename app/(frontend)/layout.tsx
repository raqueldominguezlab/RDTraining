import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";
import Footer from "./_components/Footer";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://planes.rdtraining.es'

// Lo que se ve en la pestaña y al compartir el enlace por WhatsApp o Instagram
const TITULO = 'Planes HYROX de 8 y 12 semanas | RD Training'
const DESCRIPCION =
  'Prepara tu próximo HYROX con un plan en PDF: 5 o 6 sesiones por semana, explicadas paso a paso, y un simulacro de carrera.'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  // Web solo accesible por enlace directo: no indexar en buscadores.
  robots: { index: false, follow: false },
  title: {
    default: TITULO,
    template: '%s | RD Training',
  },
  description: DESCRIPCION,
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    siteName: 'RD Training',
    title: TITULO,
    description: DESCRIPCION,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITULO,
    description: DESCRIPCION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${poppins.variable} antialiased bg-white dark:bg-neutral-950 flex flex-col min-h-screen`}
      >
        <main className="flex-1">{children}</main>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
