'use client'

import { useState, useTransition } from 'react'
import { avisame } from './acciones'

export default function Avisame({ ficha }: { ficha: string }) {
  const [estado, setEstado] = useState<'libre' | 'hecho' | 'error'>('libre')
  const [enviando, iniciar] = useTransition()

  if (estado === 'hecho') {
    return (
      <p role="status" className="font-semibold">
        Hecho: te escribiré cuando haya planes nuevos u ofertas.
      </p>
    )
  }

  return (
    <>
      <button
        type="button"
        disabled={enviando}
        onClick={() => iniciar(async () => setEstado((await avisame(ficha)) ? 'hecho' : 'error'))}
        className="rounded-lg border-2 border-current px-6 py-3 font-semibold hover:bg-gray-900 hover:text-white disabled:opacity-60 dark:hover:bg-white dark:hover:text-black"
      >
        {enviando ? 'Guardando…' : 'Avísame'}
      </button>
      {estado === 'error' && (
        <p role="alert" className="mt-3 text-red-700 dark:text-red-400">
          No se ha podido guardar. Vuelve a pulsar el botón en un momento.
        </p>
      )}
    </>
  )
}
