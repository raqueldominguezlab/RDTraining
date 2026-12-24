'use server'

import { guardarAviso } from '@/utils/informeTest'

export async function avisame(ficha: string): Promise<boolean> {
  return guardarAviso(String(ficha))
}
