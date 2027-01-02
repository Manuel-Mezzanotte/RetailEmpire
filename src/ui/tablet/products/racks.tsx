'use client'

import { cn } from 'cn'
import { ArrowDown, ArrowRight, Truck, X } from 'lucide-react'
import { use, useId, useRef, type ReactNode } from 'react'
import { fits, getFurniture, getGoods, holds as holdsIn, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { AssignPage, Suitable } from '@/shared/pages/assign'
import type { ShelfCard } from '@/shared/pages/furniture'
import type { Rack } from '@/shared/pages/stockroom'
import { format, furnitureName, parts, sayReason, tablet } from '@/text'
import { placeName } from '../../cards/chosen-name'
import { AddRack } from '../../game/add-rack'
import { Cutout, Miniature } from '../../game/miniature'
import { ThingName } from '../../game/names'
import { usePage, useShop } from '../../game/shop'
import { useKeys } from '../../keys'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Badge } from '../../parts/amount'
import { CameFrom } from '../../parts/back'
import { Button, IconButton } from '../../parts/button'
import { Icon } from '../../parts/icon'
import { Picture } from '../../parts/picture'
import { ModuleTile, ProductTile } from '../../parts/product-tiles'
import { Scroller } from '../../parts/scroller'
import { EmptySpot, Tile, TileButton } from '../../parts/tile'
import { Catalog } from '../grid'

interface RacksProps {
  readonly racks: readonly Rack[]
  /** Il prodotto a cui si sta assegnando un modulo (SC-224). */
  readonly assign: CatalogId | null
}
export const Racks = ({ racks, assign }: RacksProps) => (assign ? <WhereToPut racks={racks} product={assign} /> : <AllRacks racks={racks} />)

/** Gli scaffali del retro (SC-81), uno per uno, con i loro moduli. Scelto un modulo, a destra si legge che cosa ci si può mettere. */
function AllRacks({ racks }: Pick<RacksProps, 'racks'>) {
  const { memory } = useShop(), [{ modules }, keep] = useMemory(memory, 'products')
  // se quello scelto è stato venduto non c'è più niente di scelto
  const rack = racks.find(({ id }) => id === modules?.rack), shelf = rack && modules?.shelves.at(0)
  const page = useRef<HTMLDivElement>(null)
  const close = (wasInside: boolean): void => {
    // chi era nel riquadro con la tastiera riparte dal modulo che aveva scelto (SC-167)
    if (wasInside) page.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
    keep({ modules: null })
  }
  return (
    <div ref={page} className="flex min-h-0 flex-1 gap-4 pb-1.75 narrow:gap-2.5">
      {/* due colonne anche senza il riquadro a destra: chi sceglie un modulo lo ritrova dov'era */}
      <Catalog columns="half" point={memory.point('racks')}>
        {racks.map((one) => (
          <RackBox key={one.id} rack={one}>
            {(its, at) => <Module rack={one} shelf={its} at={at} isChosen={one === rack && shelf === at} onClick={() => keep({ modules: { rack: one.id, shelves: [at] } })} />}
          </RackBox>
        ))}
      </Catalog>
      {rack && shelf !== undefined && <Pick rack={rack} shelf={shelf} onClose={close} />}
    </div>
  )
}

/** Un modulo che può diventare di quel prodotto: nessuno l'ha prenotato, e dentro non c'è niente, o c'è già lui (ME-39). */
const isFreeFor = (product: CatalogId, { product: inside, label }: ShelfCard): boolean => label === null && (inside === null || inside === product)

/** «Dove mettiamo i ceci?» (SC-224): gli scaffali in cui può stare, e ogni modulo libero ha «Metti qui». Scelto, si torna da dove si era venuti. */
function WhereToPut({ racks, product }: { readonly racks: readonly Rack[]; readonly product: CatalogId }) {
  const { memory } = useShop(), [, keep] = useMemory(memory, 'products'), { words } = useTexts(tablet).products, { cancel } = useTexts(parts).buttons, way = use(CameFrom)
  const mine = racks.filter(({ model }) => fits(getFurniture(model), getGoods(product))), isPlace = mine.some(({ shelves }) => shelves.some((shelf) => isFreeFor(product, shelf)))
  const leave = (): void => (way ? way.go() : keep({ page: 'stockroom', assign: null }))
  useKeys('confirm', ({ key }) => {
    if (key === 'Escape') leave()
    return key === 'Escape'
  })
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 low:gap-2.5">
      <Tile className="flex shrink-0 items-center gap-4 p-2 pr-3.5 pb-2.5">
        <Picture className="h-15.5 w-24 shrink-0 low:h-13 low:w-20"><Cutout model={product} /></Picture>
        <h3 className="strong mr-auto text-[23px] leading-[1.2] low:text-xl low:leading-[1.2]">{isPlace ? words.whereToPut({ product }) : words.noPlaceFor({ product })}</h3>
        {!isPlace && <AddRack />}
        <Button onClick={leave}>{cancel}</Button>
      </Tile>
      <Catalog columns="racks" point={memory.point('racks to put')}>
        {mine.map((rack) => (
          <RackBox key={rack.id} rack={rack}>
            {(shelf, at) => isFreeFor(product, shelf)
              ? <PutHere rack={rack} at={at} product={product} onDone={leave} />
              : <div inert className="opacity-55"><Module rack={rack} shelf={shelf} at={at} isChosen={false} isBusy /></div>}
          </RackBox>
        ))}
      </Catalog>
    </div>
  )
}

interface RackBoxProps {
  readonly rack: Rack
  /** Che cosa si vede al posto di ogni modulo, che si conta da 1. */
  readonly children: (shelf: ShelfCard, at: number) => ReactNode
}
/** Uno scaffale: il nome, l'immagine, e i suoi moduli uno sotto l'altro. */
function RackBox({ rack, children }: RackBoxProps) {
  return (
    <li className="tile p-2.5 pb-4 leading-tight">
      <h3 className="mb-2 pl-1 text-lg leading-tight"><ThingName of={rack} className="strong -my-0.5" /></h3>
      <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 narrow:grid-cols-[60px_minmax(0,1fr)] narrow:gap-2.25">
        <Miniature model={rack.model} className="h-full" />
        <ul className="grid gap-3 low:gap-2.5">
          {rack.shelves.map((shelf, index) => <li key={index}>{children(shelf, index + 1)}</li>)}
        </ul>
      </div>
    </li>
  )
}

interface PutHereProps {
  readonly rack: Rack
  readonly at: number
  readonly product: CatalogId
  readonly onDone: () => void
}
/** «Metti qui»: il modulo diventa di quel prodotto. Sotto, quanti ce ne stanno. */
function PutHere({ rack, at, product, onDone }: PutHereProps) {
  const { controls } = useShop(), { buttons, words } = useTexts(tablet).products, box = useRef<HTMLButtonElement>(null), units = holdsIn(getFurniture(rack.model), getGoods(product))
  const put = (): void => {
    if (box.current) controls.give({ do: 'shelf.assign', furniture: rack.id, shelves: [at], product }, box.current.getBoundingClientRect(), (done) => { if (done) onDone() })
  }
  return (
    <TileButton ref={box} label={`${buttons.putHere}: ${placeName(rack.model, at, useLanguage())}`} onClick={put} className="invites grid h-22 w-full place-content-center justify-items-center gap-0.5 rounded-[15px] text-lg leading-[1.2] [--thick:5px] low:h-20">
      <span className="flex items-center gap-2.25"><Icon of={ArrowDown} size={22} bold />{buttons.putHere}</span>
      <span className="text-base leading-[1.2] font-normal">{words.fitHere({ units })}</span>
    </TileButton>
  )
}

interface ModuleProps {
  readonly rack: Rack
  readonly shelf: ShelfCard
  readonly at: number
  readonly isChosen: boolean
  /** Si guarda e basta: se ne sta cercando un altro, libero. */
  readonly isBusy?: boolean
  readonly onClick?: () => void
}
/** Un modulo: ciò che contiene, o il posto vuoto. Il lucchetto dice che aspetta solo quel prodotto (ME-39). */
function Module({ rack, shelf: { product, label, units, holds, can }, at, isChosen, isBusy = false, onClick = () => {} }: ModuleProps) {
  const language = useLanguage(), { buttons, words } = useTexts(tablet).products, place = placeName(rack.model, at, language)
  if (!product) return <EmptySpot chosen={isChosen} icon={isChosen ? ArrowRight : undefined} label={`${buttons.fill}: ${place}`} onClick={onClick} className="h-22 w-full low:h-20">{isChosen ? buttons.choose : buttons.fill}</EmptySpot>
  const only = label === null || isBusy ? undefined : label === product ? words.only : words.onlyLater({ product: label })
  return (
    <ModuleTile
      picture={<Cutout model={product} />} name={nameOf(product)[language]} units={units} holds={holds} amount={<span className="font-normal tabular-nums">{words.filled({ units, holds })}</span>}
      only={only} chosen={isChosen} why={can.assign && can.assign.code !== 'impossible' ? sayReason(can.assign, language) : null} onClick={onClick} className="w-full"
    />
  )
}

/** «Che cosa ci metti?» (SC-61): vale appena si sceglie, senza conferma, e il riquadro resta per il modulo dopo. Esc lo chiude, e un'altra volta chiude il tablet. */
function Pick({ rack, shelf, onClose }: { readonly rack: Rack; readonly shelf: number; readonly onClose: (wasInside: boolean) => void }) {
  const shop = useShop(), page = usePage<AssignPage>(shop, { page: 'assign', of: rack.id, shelves: [shelf] }), language = useLanguage(), { buttons, words } = useTexts(tablet).products, id = useId(), box = useRef<HTMLDivElement>(null), all = useRef<HTMLElement>(null)
  const close = (): void => onClose(all.current?.contains(document.activeElement) ?? false)
  useKeys('confirm', ({ key }) => {
    if (key === 'Escape') close()
    return key === 'Escape'
  })
  const give = (product: CatalogId | null): void => {
    if (box.current) shop.controls.give({ do: 'shelf.assign', furniture: rack.id, shelves: [shelf], product }, box.current.getBoundingClientRect(), () => {})
  }
  const free = page?.can.free
  return (
    <section ref={all} aria-labelledby={id} className="tile flex w-101 shrink-0 flex-col gap-3 overflow-hidden px-3 pt-3.5 narrow:w-68">
      <header className="flex shrink-0 items-start justify-between gap-2 pl-1">
        <div className="min-w-0 leading-tight">
          <p className="text-muted-foreground">{furnitureName(rack, language)}, {placeName(rack.model, shelf, language)}</p>
          <h3 id={id} className="strong mt-0.5 text-[23px] leading-tight narrow:text-xl narrow:leading-tight">{words.whatGoes}</h3>
        </div>
        <IconButton icon={X} label={words.closePick} onClick={close} />
      </header>
      <div ref={box} className="flex min-h-0 flex-1 rounded-t-xl bg-muted px-2.5 pt-3">
        {page && (
          // un altro modulo è un altro elenco, e si guarda dall'inizio
          <Scroller key={`${rack.id} ${shelf}`}>
            <ul className="grid grid-cols-3 gap-x-2.75 gap-y-3.5 narrow:grid-cols-2">
              {page.choices.map((choice) => <li key={choice.product}><Choice choice={choice} isNow={choice.product === page.label} onClick={() => give(choice.product)} /></li>)}
              {free?.code !== 'impossible' && (
                <li className="grid"><TileButton why={free && sayReason(free, language)} onClick={() => give(null)} className="grid min-h-28 w-full place-items-center px-2 text-center leading-tight"><span>{buttons.leaveFree}</span></TileButton></li>
              )}
            </ul>
          </Scroller>
        )}
      </div>
    </section>
  )
}

/** Da quante lettere un nome non ci sta più, nella finestra stretta e in tutte. */
const TIGHT = 10, LONG = 14

/** Un prodotto che ci può stare, con quanti pezzi. L'etichetta dice i pezzi senza un modulo: quelli che il negozio ha già, o quelli in viaggio, con il camion. */
function Choice({ choice: { product, waiting, arriving, holds }, isNow, onClick }: { readonly choice: Suitable; readonly isNow: boolean; readonly onClick: () => void }) {
  const language = useLanguage(), { count } = format[language], { words } = useTexts(tablet).products, name = nameOf(product)[language], note = words.upTo({ units: holds })
  const has = waiting > 0 ? words.youHave({ units: waiting }) : arriving > 0 && `${words.coming} ${count(arriving)}`
  return (
    <ProductTile
      picture={<><Cutout model={product} />{has && <Badge className="absolute right-0 bottom-0 flex items-center gap-1 leading-tight tabular-nums">{waiting > 0 ? has : <><Icon of={Truck} size={18} />{count(arriving)}</>}</Badge>}</>}
      // chi legge ad alta voce sente prima il nome, poi l'etichetta che sta sull'immagine
      label={[name, note, has].filter(Boolean).join(', ')} name={name} note={note} chosen={isNow} onClick={onClick}
      // qui le tessere sono strette: prima dei puntini il nome si scrive più stretto, e poi va su due righe (SC-183)
      className={cn('grid size-full grid-cols-[minmax(0,1fr)] content-start', name.length > TIGHT && 'narrow:[&_b]:font-condensed', name.length > LONG && '[&_b]:leading-tight [&_b]:whitespace-normal')}
    />
  )
}
