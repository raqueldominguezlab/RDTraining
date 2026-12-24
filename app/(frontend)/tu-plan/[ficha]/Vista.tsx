'use client'

import { useEffect } from 'react'
import { paginaVista } from './acciones'

/** Apunta que la ha abierto una persona; los antivirus del correo no ejecutan esto. */
export default function Vista({ ficha }: { ficha: string }) {
  useEffect(() => {
    void paginaVista(ficha)
  }, [ficha])
  return null
}
