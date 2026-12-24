'use client'

import { Analytics } from '@vercel/analytics/react'

// La dirección de /tu-plan es personal: en las estadísticas cuenta como una sola página.
export default function Visitas() {
  return (
    <Analytics
      beforeSend={(evento) => ({
        ...evento,
        url: evento.url.replace(/\/tu-plan\/[0-9a-f]{20}/, '/tu-plan/persona'),
      })}
    />
  )
}
