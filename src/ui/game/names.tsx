'use client'

import { cn } from 'cn'
import { nameOf } from '@/catalog'
import type { CatalogId, Named } from '@/shared/basics'
import { furnitureName } from '@/text'
import { useLanguage } from '../language'
import { usePageName } from '../parts/back'
import { leaveAfterClick } from '../parts/button'
import { useShop } from './shop'

interface ProductNameProps {
  readonly product: CatalogId
  /** Un nome più corto di quello del catalogo, dove si capisce lo stesso: «Buste» nella scheda di una cassa (ME-112). */
  readonly children?: string
  readonly className?: string
}
/** Apre la scheda di un prodotto (SC-84); con il «‹» si torna alla pagina da cui si è partiti. */
export function useOpenProduct(): (product: CatalogId) => void {
  const { controls } = useShop(), from = usePageName()
  return (product) => controls.go({ to: 'products', at: { page: { of: product } } }, from)
}

/** Il nome di un prodotto: cliccandolo si apre la sua pagina (SC-13, SC-84). */
export function ProductName({ product, children, className }: ProductNameProps) {
  const open = useOpenProduct(), name = nameOf(product)[useLanguage()]
  return <Name className={className} onClick={() => open(product)}>{children ?? name}</Name>
}

/** L'immagine di un prodotto, dove il suo nome non è scritto accanto: riempie il suo `Picture`, e porta dove porterebbe il nome (SC-13). */
export function ProductSpot({ product }: Pick<ProductNameProps, 'product'>) {
  const open = useOpenProduct(), name = nameOf(product)[useLanguage()]
  return (
    <button
      type="button" aria-label={name} title={name}
      className="absolute inset-0 cursor-pointer rounded-[inherit]"
      onClick={(event) => {
        leaveAfterClick(event)
        open(product)
      }}
    />
  )
}

interface ThingNameProps {
  readonly of: Named
  /** Il ripiano di cui si parla: la scheda si apre già lì. */
  readonly shelf?: number
  readonly className?: string
}
/** Il nome di un arredo del negozio: la vista ci va, e si apre la sua scheda (SC-13). */
export function ThingName({ of, shelf, className }: ThingNameProps) {
  const { controls } = useShop(), from = usePageName()
  return <Name className={className} onClick={() => controls.go({ to: 'card', of: of.id, shelf }, from)}>{furnitureName(of, useLanguage())}</Name>
}

interface ModelNameProps {
  readonly model: CatalogId
  readonly className?: string
}
/** Il nome di un arredo del catalogo, dove non si parla di uno del negozio, come nel registro: si apre la sua pagina in «Costruisci» (SC-13, SC-75). */
export function ModelName({ model, className }: ModelNameProps) {
  const { controls } = useShop(), from = usePageName()
  return <Name className={className} onClick={() => controls.go({ to: 'build', at: { of: model } }, from)}>{nameOf(model)[useLanguage()]}</Name>
}

interface NameProps {
  readonly children: string
  readonly className?: string
  readonly onClick: () => void
}
/** Qualcosa che cliccato porta altrove. Il filo sotto c'è solo con il mouse sopra o arrivandoci con la tastiera (SC-13). È alto come un pulsante (SC-171), ma la riga in cui sta resta alta com'era. */
export function Name({ children, className, onClick }: NameProps) {
  return (
    <button
      type="button"
      className={cn('-my-1 inline-flex min-h-8 min-w-8 cursor-pointer items-center text-left underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:underline', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {children}
    </button>
  )
}
