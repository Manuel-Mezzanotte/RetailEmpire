'use client'

import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { nameOf } from '@/catalog'
import type { DockPage } from '@/shared/pages/dock'
import type { ShelfCard } from '@/shared/pages/furniture'
import type { ProductPage } from '@/shared/pages/product'
import type { Rack } from '@/shared/pages/stockroom'
import type { Reason } from '@/shared/reasons'
import { cards, format } from '@/text'
import { Cutout } from '../game/miniature'
import { useOpenProduct } from '../game/names'
import { useLanguage, useTexts } from '../language'
import { Badge, PriceTag } from '../parts/amount'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { ShortName } from '../parts/product-tiles'
import { TileButton } from '../parts/tile'
import { Actions, changeProduct, takeBack as takeBackLook, type Action } from './actions'
import { AtDock, Store, useWaits } from './at-dock'
import { useChosenName } from './chosen-name'
import { isRack, together } from './layout'
import { NextStep, OnIt, OwnerButton } from './main-button'

interface ShelfActionsProps {
  /** La scheda di un arredo, o uno scaffale del retro nel tablet (SC-81). `coming`: ci sta già portando la merce (SC-57). */
  readonly page: Rack & { readonly coming?: boolean }
  /** Ciò che aspetta allo scarico: si legge sopra i pulsanti di uno scaffale del retro (ME-46). */
  readonly dock?: DockPage | null
  readonly chosen: readonly number[]
  /** La pagina del prodotto scelto, per il suo prezzo. */
  readonly goods?: ProductPage | null
  /** Apre l'elenco dei prodotti per quei ripiani (SC-61). */
  readonly onAssign: (shelves: readonly number[]) => void
  /** Si torna dall'elenco, aperto con la tastiera: si riparte dal suo pulsante. */
  readonly takesFocus: boolean
  /** I posti vuoti aprono da soli l'elenco: «Metti un prodotto» è già scritto lì, e non serve anche un pulsante. */
  readonly spotsOpen?: boolean
  /** «Sposta», che nella scheda è l'ultima della fila. */
  readonly move?: Action
}
const isMissing = (why: Reason | null): boolean => why?.code === 'impossible'

/** Che cosa si è scelto e che cosa se ne può fare (SC-59, SC-60). */
export function ShelfActions(props: ShelfActionsProps) {
  const shelves = props.chosen.map((shelf) => props.page.shelves[shelf - 1])
  return isRack(props.page.model) ? <Modules key={`${props.page.id} ${props.chosen}`} {...props} shelves={shelves} /> : <OnShow {...props} shelves={shelves} />
}

interface AboutProps extends ShelfActionsProps { readonly shelves: readonly ShelfCard[] }

/** Di che cosa si parla, se i ripiani sono più di uno: «Latte fresco · 3 ripiani scelti» e il prezzo (SC-60, SC-E2). Se è un prodotto solo è una tessera, e apre la sua scheda. */
function Chosen({ page, chosen, shelves, goods }: AboutProps) {
  const { words } = useTexts(cards).shelves, language = useLanguage(), { fullMoney } = format[language], name = useChosenName(page, chosen), open = useOpenProduct(), [{ product, label }] = shelves
  // tutti lo stesso prodotto: se ne legge il nome; se no «Porta destra», «Tutti i ripiani»
  const isOne = product !== null && shelves.every((shelf) => shelf.product === product), after = !isOne || isRack(page.model) || shelves.length > 1 || label === product ? null : label ? words.then({ product: label }) : words.thenNothing
  // alta come la tessera: scegliendo un ripiano i pulsanti sotto restano dove sono
  if (!isOne) return <p className="flex h-11.5 items-center px-1.5 text-[19px] leading-tight low:h-8.75"><b className="strong">{name}</b></p>
  return (
    <TileButton onClick={() => open(product)} className="flex h-11.5 w-full items-center gap-2 rounded-xl py-1 pr-1.5 pl-1.25 text-[17px] leading-tight [--thick:5px] low:h-8.75 low:[--thick:4px]">
      <Picture className="h-full w-11 shrink-0 rounded-lg"><Cutout model={product} /></Picture>
      <ShortName className="min-w-0">{nameOf(product)[language]}</ShortName>
      {shelves.length > 1 && shelves.length < page.shelves.length && <Badge className="shrink-0 rounded-[9px] px-2 py-0.75 font-condensed text-base leading-tight">{words.several({ shelves: shelves.length })}</Badge>}
      {after && <span className="min-w-0 truncate text-base font-normal text-muted-foreground">{after}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-1">
        {goods?.product === product && goods.price && <PriceTag className="text-lg leading-tight">{fullMoney(goods.price.price)}</PriceTag>}
        <Icon of={ChevronRight} size={20} bold />
      </span>
    </TileButton>
  )
}

/** Un arredo che espone: si rifornisce, si cambia prodotto, si riporta indietro. */
function OnShow(props: AboutProps) {
  const { page, chosen, shelves, onAssign, takesFocus, move } = props, { buttons, words } = useTexts(cards).thing
  const [restock, assign, takeBack] = (['restock', 'assign', 'takeBack'] as const).map((button) => together(shelves, button)), isFree = shelves.every(({ product }) => product === null)
  return (
    <>
      {page.shelves.length > 1 && <Chosen {...props} />}
      {/* senza un cartellino non c'è niente da rifornire: la prima cosa da fare è scegliere il prodotto, e allora il pulsante blu è quello */}
      {isMissing(restock)
        ? !isMissing(assign) && <NextStep icon={Plus} onClick={() => onAssign(chosen)} takesFocus={takesFocus}>{buttons.assign}</NextStep>
        : page.coming
        ? <OnIt>{words.bringing}</OnIt>
        : <OwnerButton command={{ do: 'owner.work', work: { kind: 'restock', furniture: page.id, shelves: chosen } }} can={restock}>{buttons.restock}</OwnerButton>}
      <Actions
        small={page.shelves.length > 1}
        all={[
          ...(isMissing(restock) ? [] : [changeProduct(page.model, shelves[0].label, { name: buttons.change, short: buttons.changeShort, can: assign, does: () => onAssign(chosen), takesFocus })]),
          // su un ripiano senza niente non c'è niente da riportare: la tessera non serve
          ...(isFree ? [] : [takeBackLook({ name: buttons.takeBack, short: buttons.takeBackShort, can: takeBack, does: { do: 'owner.work', work: { kind: 'takeBack', furniture: page.id, shelves: chosen } } })]),
          ...(move ? [move] : []),
        ]}
      />
    </>
  )
}

/** Uno scaffale del retro: i suoi moduli si riempiono da soli alla consegna. Si dà loro un prodotto, e ciò che aspetta allo scarico si porta dentro. */
function Modules(props: AboutProps) {
  const { page, dock, chosen, shelves, onAssign, takesFocus, spotsOpen = false, move } = props
  const { buttons } = useTexts(cards).thing, waits = useWaits(dock)
  // si decide quando lo si sceglie: in un modulo vuoto la merce arriva da sola, e la scheda non si deve muovere sotto il puntatore
  const [hadGoods] = useState(chosen.length < page.shelves.length && shelves[0].product !== null)
  // senza averne scelto uno si parla di quelli che un prodotto ce l'hanno: gli altri hanno già il loro «Metti un prodotto»
  const withGoods = (of: readonly number[]): readonly number[] => of.filter((shelf) => page.shelves[shelf - 1].product !== null)
  const mine = withGoods(chosen), used = mine.length || !spotsOpen ? mine : withGoods(page.shelves.map((_, index) => index + 1)), about = used.length ? used : chosen, assign = together(about.map((shelf) => page.shelves[shelf - 1]), 'assign')
  const change = changeProduct(page.model, page.shelves[about[0] - 1].product, { name: buttons.change, short: buttons.changeShort, can: used.length > 0 ? assign : { code: 'impossible' }, does: () => onAssign(about), takesFocus })
  return (
    <>
      {/* scelto un modulo, si legge che cosa c'è dentro, e da lì si va alla sua scheda (SC-60) */}
      {hadGoods && <Chosen {...props} />}
      {waits && dock && <AtDock page={dock} />}
      {waits && dock ? <Store page={dock} /> : !spotsOpen && used.length === 0 && !assign && <NextStep icon={Plus} onClick={() => onAssign(chosen)} takesFocus={takesFocus}>{buttons.assign}</NextStep>}
      {/* «Cambia prodotto» compare da sola, quando nei moduli vuoti entra la prima merce */}
      <Actions growing all={[change, ...(move ? [move] : [])]} />
    </>
  )
}
