'use client'

import type { OrderLine } from '@/shared/commands'
import { tablet } from '@/text'
import { ProductName } from '../../game/names'
import { useTexts } from '../../language'

/** «Spaghetti · 2 colli»: il nome apre la pagina del prodotto. */
export function Crates({ product, crates }: OrderLine) {
  return <><ProductName product={product} /> · {useTexts(tablet).products.words.crates({ crates })}</>
}
