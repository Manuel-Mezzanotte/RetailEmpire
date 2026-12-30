'use client'

import { cn } from 'cn'
import { ShoppingCart } from 'lucide-react'
import { tablet } from '@/text'
import { useShop } from '../../game/shop'
import { useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Button } from '../../parts/button'

/** Il carrello in fondo a «Ordina»: è uno solo, e chi salta lì lo cerca con questo nome. */
export const CART = 'cart-bar'

/** «Vai al carrello» (SC-167): si vede solo quando ci si arriva con Tab, e porta su «Guarda e paga» senza passare da tutto il catalogo. */
export function ToCart({ className }: { readonly className?: string }) {
  const { memory } = useShop(), [{ page }] = useMemory(memory, 'products'), [{ lines }] = useMemory(memory, 'cart'), { buttons } = useTexts(tablet).products
  return page === 'order' && lines.length > 0 && (
    // fuori dalla fila: un pulsante di suo prenderebbe un posto nella griglia di chi lo contiene
    <span className={cn('absolute z-2 flex justify-center', className)}>
      <Button icon={ShoppingCart} onClick={() => document.getElementById(CART)?.querySelector('button')?.focus()} className="whitespace-nowrap not-focus:sr-only">{buttons.toCart}</Button>
    </span>
  )
}
