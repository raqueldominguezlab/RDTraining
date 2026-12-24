'use client'

import { useEffect, useState } from 'react'

/** Barra fija en el móvil que lleva a la compra; se esconde al llegar a la tarjeta. */
export default function BarraPlan({
  destino,
  plan,
  precio,
}: {
  destino: string
  plan: string
  precio: string
}) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const tarjeta = document.getElementById(destino)
    if (!tarjeta) return
    const vigia = new IntersectionObserver(([e]) =>
      setVisible(!e.isIntersecting && e.boundingClientRect.top > 0)
    )
    vigia.observe(tarjeta)
    return () => vigia.disconnect()
  }, [destino])

  return (
    <div
      inert={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-gray-200 bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-200 motion-reduce:transition-none md:hidden dark:border-gray-700 dark:bg-gray-900 ${
        visible ? '' : 'translate-y-full'
      }`}
    >
      <p className="leading-tight">
        {plan}
        <strong className="block text-lg font-bold">{precio}</strong>
      </p>
      <a
        href={`#${destino}`}
        className="shrink-0 rounded-lg bg-accent-600 px-5 py-3 font-semibold text-white hover:bg-accent-700"
      >
        Lo quiero
      </a>
    </div>
  )
}
