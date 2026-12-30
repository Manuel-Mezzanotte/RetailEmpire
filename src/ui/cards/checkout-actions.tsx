'use client'

import { PackageOpen, ScanBarcode } from 'lucide-react'
import { useState } from 'react'
import type { CheckoutPage } from '@/shared/pages/checkout'
import { cards } from '@/text'
import type { Open } from '../game/controls'
import { useTexts } from '../language'
import { Actions, type Action } from './actions'
import { together } from './layout'
import { OnIt, OwnerButton } from './main-button'

/** Che cosa c'è al posto del pulsante blu, che si preme anche con Invio (SC-165). */
export interface CheckoutLayout {
  /** Che cosa fa il pulsante blu, o la riga che ne prende il posto (SC-57); `null` se non c'è. */
  readonly blue: 'serve' | 'restock' | null
  /** Le tessere sotto, prima di «Sposta». */
  readonly tiles: readonly ('serve' | 'restock')[]
}
const isWithoutBags = ({ shelves }: CheckoutPage): boolean => shelves.some(({ missing }) => missing)

/**
 * Come stanno i pulsanti (SC-59). Quello blu è la mossa che ci si aspetta: portare le buste se mancano, perché senza non si serve nessuno
 * (CL-160); sennò servire, se c'è la fila e non c'è nessuno. Ciò che è già comparso resta al suo posto anche quando non serve più: una fila
 * va e viene, e la scheda non deve saltare ogni volta. `before`: com'erano un attimo fa.
 */
export function layoutOf(page: CheckoutPage, before: CheckoutLayout | null): CheckoutLayout {
  const blue = isWithoutBags(page) ? 'restock' : before?.blue || (page.waiting > 0 && !page.serves) ? 'serve' : null
  const tiles = (['serve', 'restock'] as const).filter((tile) => tile !== blue && (tile === 'restock' || !page.serves || before?.tiles.includes('serve')))
  return { blue, tiles }
}

export interface CheckoutButtons {
  readonly layout: CheckoutLayout
  /** Il puntatore è sui pulsanti, o se n'è andato. */
  readonly onOver: (isOver: boolean) => void
}
/** Tiene i pulsanti dove sono finché il puntatore ci sta sopra: premendone uno non se ne trova sotto un altro. `open`: un clic nuovo nel negozio ricomincia. */
export function useCheckoutButtons(page: CheckoutPage | null, open: Open): CheckoutButtons {
  const [kept, setKept] = useState<{ readonly open: Open; readonly layout: CheckoutLayout } | null>(null), [isOver, setOver] = useState(false)
  const before = kept?.open === open ? kept.layout : null, layout = !page || (before && isOver) ? before : layoutOf(page, before)
  if (layout && (layout.blue !== before?.blue || layout.tiles.join() !== before.tiles.join())) setKept({ open, layout })
  return { layout: layout ?? { blue: null, tiles: [] }, onOver: setOver }
}

/** Se che ci sei tu, o che ci stai andando, si legge al posto del pulsante blu. */
export const isSaidIn = ({ blue }: CheckoutLayout, page: CheckoutPage): boolean => blue === 'serve' && page.serves !== null

interface CheckoutActionsProps { readonly page: CheckoutPage; readonly layout: CheckoutLayout; readonly move?: Action }
/** «Servi», «Rifornisci» e «Sposta». Una tessera che adesso non serve, perché ci stai già pensando tu, resta lì spenta e lo dice. */
export function CheckoutActions({ page, layout: { blue, tiles }, move }: CheckoutActionsProps) {
  const { checkout: { buttons, words }, thing } = useTexts(cards), { id, serves, coming, shelves, can } = page
  const serve = { command: { do: 'owner.work', work: { kind: 'serve', station: id } }, can: can.serve } as const
  const restock = { command: { do: 'owner.work', work: { kind: 'restock', furniture: id, shelves: shelves.map((_, index) => index + 1) } }, can: together(shelves, 'restock') } as const
  const all: Readonly<Record<'serve' | 'restock', Action>> = {
    serve: { name: buttons.serve, icon: ScanBarcode, picture: null, can: serve.can, does: serve.command, doing: serves ? words[serves] : undefined },
    restock: { name: thing.buttons.restock, icon: PackageOpen, picture: null, can: restock.can, does: restock.command, doing: coming ? words.bringing : undefined },
  }
  return (
    <>
      {/* lo decide la disposizione, non la pagina: se le buste arrivano mentre il mouse è qui, il blu non diventa un secondo «Servi» */}
      {blue === 'restock' && (coming ? <OnIt>{words.bringing}</OnIt> : <OwnerButton {...restock}>{thing.buttons.restock}</OwnerButton>)}
      {blue === 'serve' && (serves ? <OnIt>{words[serves]}</OnIt> : <OwnerButton {...serve}>{buttons.serve}</OwnerButton>)}
      <Actions small all={[...tiles.map((tile) => all[tile]), ...(move ? [move] : [])]} />
    </>
  )
}
