'use client'

// Il carrello (SC-78). Che cosa c'è dentro lo tiene il tablet; il conto lo fanno le regole, e qui non si somma niente.
import type { CatalogId } from '@/shared/basics'
import type { OrderLine } from '@/shared/commands'
import type { CartPage } from '@/shared/pages/cart'
import { useLastPage, useShop } from '../../game/shop'
import { useMemory } from '../../memory'

/**
 * Un collo in più (1) o in meno (-1) di un prodotto. Uno nuovo va in fondo: se non c'è posto per tutto, i colli si guardano in quest'ordine
 * (ME-32). Tolto l'ultimo, la sua riga non c'è più.
 */
export function withCrate(lines: readonly OrderLine[], product: CatalogId, by: 1 | -1): readonly OrderLine[] {
  if (!lines.some((line) => line.product === product)) return [...lines, { product, crates: 1 }]
  return lines.map((line) => (line.product === product ? { product, crates: line.crates + by } : line)).filter(({ crates }) => crates > 0)
}

/** Almeno quei colli di un prodotto: se nel carrello ce n'è già di più, restano quelli. */
export function withAtLeast(lines: readonly OrderLine[], product: CatalogId, crates: number): readonly OrderLine[] {
  if (!lines.some((line) => line.product === product)) return [...lines, { product, crates }]
  return lines.map((line) => (line.product === product ? { product, crates: Math.max(line.crates, crates) } : line))
}

interface Cart {
  readonly lines: readonly OrderLine[]
  readonly put: (lines: readonly OrderLine[]) => void
  readonly change: (product: CatalogId, by: 1 | -1) => void
  /** Il conto. Cambiato un collo, per un attimo è ancora quello di prima, e `isNew` è falso. */
  readonly bill: CartPage | null
  readonly isNew: boolean
}

export function useCart(): Cart {
  const shop = useShop(), [{ lines }, keep] = useMemory(shop.memory, 'cart'), { page, isNew } = useLastPage<CartPage>(shop, { page: 'cart', cart: lines })
  const put = (next: readonly OrderLine[]): void => keep({ lines: next })
  return { lines, put, change: (product, by) => put(withCrate(shop.memory.now().cart.lines, product, by)), bill: page ?? null, isNew }
}
