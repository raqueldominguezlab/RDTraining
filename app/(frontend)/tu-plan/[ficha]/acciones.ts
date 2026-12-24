'use server'

import { apuntar } from '@/utils/informeTest'

export async function avisame(ficha: string): Promise<boolean> {
  return apuntar(String(ficha), 'avisos')
}

export async function paginaVista(ficha: string): Promise<void> {
  await apuntar(String(ficha), 'visto')
}
