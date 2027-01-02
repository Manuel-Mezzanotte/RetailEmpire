'use client'

import { cn } from 'cn'
import { ChevronRight, Plus } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { BUILT_PHASE, fits, FURNITURE, getGoods, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { ProductPage as Page, ProductShelf } from '@/shared/pages/product'
import { format, furnitureName, tablet } from '@/text'
import { PriceTile } from '../../finance/price-tag'
import { CommandButton } from '../../game/command-button'
import { Cutout } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Badge, PriceTag } from '../../parts/amount'
import { Back, PageName, usePageName } from '../../parts/back'
import { Button } from '../../parts/button'
import { Empty } from '../../parts/empty'
import { FillBar } from '../../parts/fill-bar'
import { Icon } from '../../parts/icon'
import { Photo, Picture, Shelf } from '../../parts/picture'
import { Scroller } from '../../parts/scroller'
import { Tile, TileButton } from '../../parts/tile'
import { groupName, groupOf } from './groups'
import { Reserve } from './reserve'
import { withCrate } from './use-cart'

/**
 * La pagina di un prodotto (SC-84): a sinistra la confezione sulla sua mensola, con il prezzo; a destra dov'è la merce, quanta se ne vende, i
 * suoi ripiani e «Rifornisci tutti». Le buste di carta ne hanno una uguale, con le casse al posto dei ripiani e senza il prezzo. Se non ci si è
 * arrivati da un'altra pagina, «‹» porta al suo reparto in «Ordina».
 */
export function ProductPage({ product }: { readonly product: CatalogId }) {
  const shop = useShop(), page = usePage<Page>(shop, { page: 'product', of: product }), language = useLanguage(), name = nameOf(product)[language], group = groupOf(product), { buttons } = useTexts(tablet).products
  return (
    <PageName value={name}>
      <div className="flex h-full flex-col gap-4 low:gap-3">
        <header className="flex shrink-0 items-center gap-3">
          <Back home={{ name: groupName(group, language), go: () => shop.controls.go({ to: 'products', at: { page: 'order', group, search: '' } }, null) }} />
          <h2 className="strong truncate pl-1 text-[27px] leading-[1.1]">{name}</h2>
          <span className="shrink-0 text-lg text-muted-foreground">{groupName(group, language)}</span>
          {/* la merce rimasta di un prodotto che non è ancora aperto si vende, ma non si riordina (decisione 83) */}
          {page?.can.order === null && <OrderButton product={product} name={name}>{buttons.order}</OrderButton>}
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-[400px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 pb-1.75 narrow:grid-cols-[320px_minmax(0,1fr)] narrow:gap-3">
          <div className="flex min-h-0 flex-col gap-3.5 low:gap-2.5">
            <OnItsShelf product={product} price={page?.price?.price ?? null} />
            {page?.price && <PriceTile product={product} tag={page.price} />}
          </div>
          {page && (
            <div className="flex min-h-0 flex-col gap-3.5 short:gap-3 middling:gap-2.5 low:gap-2">
              <Goods page={page} />
              {page.stock && <Reserve product={product} stock={page.stock} />}
              <Shelves page={page} />
              <CommandButton main wide whyAbove size="large" photo={<Photo of="owner" />} className="justify-center text-[23px] middling:min-h-13 low:min-h-12 low:text-xl" can={page.can.restock} command={{ do: 'owner.work', work: { kind: 'restockProduct', product } }}>{buttons.restockAll}</CommandButton>
            </div>
          )}
        </div>
      </div>
    </PageName>
  )
}

/** «+ Ordina»: chi lo preme qui ha già scelto che cosa, e nel carrello lo trova. */
function OrderButton({ product, name, children }: { readonly product: CatalogId; readonly name: string; readonly children: string }) {
  const { controls, memory } = useShop(), [{ lines }, keep] = useMemory(memory, 'cart')
  return (
    <span className="ml-auto flex shrink-0">
      <Button
        icon={Plus}
        onClick={() => {
          if (!lines.some((line) => line.product === product)) keep({ lines: withCrate(lines, product, 1) })
          controls.go({ to: 'products', at: { page: 'cart' } }, name)
        }}
      >
        {children}
      </Button>
    </span>
  )
}

/** Due confezioni su una mensola, e davanti l'etichetta con il prezzo che vedono i clienti. */
function OnItsShelf({ product, price }: { readonly product: CatalogId; readonly price: number | null }) {
  const { fullMoney } = format[useLanguage()]
  return (
    <Tile className="min-h-0 flex-1 p-2.25">
      <Picture className="h-full">
        <Shelf className="h-15.5 low:h-11" />
        {[0, 1].map((at) => <Cutout key={at} model={product} large className={cn('absolute bottom-10.75 h-[min(330px,calc(100cqh-52px))] w-[46%] bg-bottom low:bottom-7.5 low:h-[calc(100cqh-38px)]', at === 0 ? 'left-[4%]' : 'left-1/2')} />)}
        {price !== null && <PriceTag className="absolute bottom-2.5 px-4.5 py-1.25 text-3xl leading-tight tabular-nums low:bottom-1.5 low:py-0.5 low:text-2xl low:leading-tight">{fullMoney(price)}</PriceTag>}
      </Picture>
    </Tile>
  )
}

/** Un materiale, come le buste: non si vende, e sta alle casse (ME-111). */
const isSupply = (product: CatalogId): boolean => getGoods(product).department === null

/** L'arredo che fa vedere «in sala»: quello dov'è già, o il primo del catalogo in cui può stare. */
const standOf = ({ product, shelves: [first] }: Page): CatalogId | undefined =>
  first?.furniture.model ?? FURNITURE.find((model) => model.phase <= BUILT_PHASE && model.category !== 'stockroom' && fits(model, getGoods(product)))?.id

/** Dov'è la merce, nell'ordine di ME-09, e quanta se ne è venduta. In mano e con i clienti si legge solo se ce n'è (ME-10): chi somma ritrova tutto ciò che ha pagato. */
function Goods({ page }: { readonly page: Page }) {
  const { words } = useTexts(tablet).products, { product, coming, dock, stockroom, displayed, carried, withCustomers, soldToday, soldInWeek, at: now } = page, stand = standOf(page), [first] = coming
  const arrivals = coming.map(({ units, arrives }) => words.arriving({ units, arrives, now })).join(', ')
  const places: readonly PlaceProps[] = [
    { name: words.coming, units: coming.reduce((sum, { units }) => sum + units, 0), picture: <Photo of="truck" />, note: first && (first.arrives > now ? words.arrivesAt({ at: first.arrives, now }) : words.waiting), more: arrivals },
    { name: words.atDock, units: dock, picture: <Photo of="crates" /> },
    { name: words.inStockroom, units: stockroom, picture: <Photo of="stockroom" />, note: carried > 0 && words.carried({ units: carried }) },
    { name: isSupply(product) ? words.atCheckouts : words.displayed, units: displayed, picture: stand && <Cutout model={stand} />, note: withCustomers > 0 && words.withCustomers({ units: withCustomers }) },
  ]
  return (
    <section aria-label={words.where} className="grid shrink-0 gap-3.5 short:gap-3 middling:gap-2.5 low:gap-2">
      <dl className="grid grid-cols-[1fr_30px_1fr_30px_1fr_30px_1fr] items-center narrow:grid-cols-[1fr_24px_1fr_24px_1fr_24px_1fr]">
        {places.map((place, at) => <Fragment key={place.name}>{at > 0 && <span className="grid place-items-center text-[#8aa3b6]"><Icon of={ChevronRight} size={26} bold /></span>}<Place {...place} /></Fragment>)}
      </dl>
      {soldToday !== null && soldInWeek !== null && (
        <dl className="grid grid-cols-2 gap-3.5 low:gap-2.5"><Sold units={soldToday} name={words.soldToday({ units: soldToday })} /><Sold units={soldInWeek} name={words.soldInWeek({ units: soldInWeek })} /></dl>
      )}
    </section>
  )
}

interface PlaceProps {
  readonly name: string
  readonly units: number
  readonly picture: ReactNode
  /** Un'etichetta sull'immagine, che non sposta niente quando compare: a che ora arriva, quanti ne ha in mano chi li porta. */
  readonly note?: string | false
  /** La stessa cosa per intero: si legge fermandoci il mouse, e la sente chi legge ad alta voce. */
  readonly more?: string
}
function Place({ name, units, picture, note, more }: PlaceProps) {
  const { count } = format[useLanguage()]
  return (
    <Tile className="flex flex-col p-2 pb-2.5 text-center leading-none middling:pb-2 low:p-1.5 low:pb-1.75">
      <div title={more || undefined}><Picture className="h-24 short:h-15 middling:h-10 low:h-8.5">{picture}{note && <Badge className="absolute right-0 bottom-0 py-0.75 leading-tight tabular-nums">{note}</Badge>}</Picture></div>
      <dd className={cn('strong mt-2 text-[32px] leading-none tabular-nums middling:mt-1.5 middling:text-[27px] middling:leading-none low:mt-1 low:text-2xl low:leading-none', units === 0 && 'text-muted-foreground')}>{count(units)}{more && <span className="sr-only">, {more}</span>}</dd>
      <dt className="mt-1 text-[17px] leading-tight font-semibold low:mt-0.5 low:text-base low:leading-tight">{name}</dt>
    </Tile>
  )
}
function Sold({ units, name }: { readonly units: number; readonly name: string }) {
  return <Tile className="flex items-center gap-3 px-4.5 py-2.75 leading-none short:py-2 low:py-1.25"><dd className={cn('strong text-[34px] leading-none tabular-nums middling:text-[27px] middling:leading-none low:text-2xl low:leading-none', units === 0 && 'text-muted-foreground')}>{format[useLanguage()].count(units)}</dd><dt className="text-[17px] leading-tight font-semibold low:text-base low:leading-tight">{name}</dt></Tile>
}

/** I ripiani che un prodotto ha nello stesso arredo, sommati: «Frigorifero a due porte 1, 14 su 16». Quelli che non si riforniscono più stanno per conto loro. */
type Stand = Omit<ProductShelf, 'shelf'> & { readonly shelf: number | undefined }
function standsOf(shelves: readonly ProductShelf[]): readonly Stand[] {
  const stands = new Map<string, Stand>()
  for (const one of shelves) {
    const key = `${one.furniture.id} ${one.assigned}`, before = stands.get(key)
    stands.set(key, before ? { ...before, shelf: undefined, units: before.units + one.units, holds: before.holds + one.holds } : one)
  }
  return [...stands.values()]
}

/** I suoi ripiani in sala, arredo per arredo; per le buste, le casse. Ognuno apre il suo arredo, già lì se il ripiano è uno solo. */
function Shelves({ page: { product, shelves } }: { readonly page: Page }) {
  const { words } = useTexts(tablet).products, ofCheckouts = isSupply(product), stands = standsOf(shelves)
  // finché ci stanno tutti arrivano fino al bordo, come le tessere sopra: il posto della barra si lascia solo quando serve
  return (
    <section aria-label={ofCheckouts ? words.checkouts : words.shelves} className="flex min-h-0 flex-1 flex-col">
      {stands.length > 0
        ? <Scroller className={cn(stands.length <= 2 && 'pr-0 [scrollbar-gutter:auto]')}><ul className="grid grid-cols-2 gap-3.5 short:gap-3 middling:gap-2.5 low:gap-2.5">{stands.map((stand) => <li key={`${stand.furniture.id} ${stand.assigned}`}><StandTile stand={stand} /></li>)}</ul></Scroller>
        : <Empty>{ofCheckouts ? words.noCheckout : words.noShelf}</Empty>}
    </section>
  )
}
function StandTile({ stand: { furniture, shelf, units, holds, assigned } }: { readonly stand: Stand }) {
  const { controls } = useShop(), from = usePageName(), language = useLanguage(), { count } = format[language], { words } = useTexts(tablet).products
  // il numero non va a capo da solo: «Scaffale a parete / piccolo 4»
  const name = furnitureName(furniture, language).replace(/ (?=\d+$)/, '\u00a0')
  return (
    <TileButton onClick={() => controls.go({ to: 'card', of: furniture.id, shelf }, from)} className="grid size-full grid-cols-[92px_minmax(0,1fr)_28px] items-center gap-3.5 p-2.25 pb-2.75 leading-[1.15] narrow:grid-cols-[72px_minmax(0,1fr)_24px] narrow:gap-2.5 low:p-1.5 low:pb-2">
      <Picture className="h-24 short:h-17 middling:h-14.5 low:h-11.5"><Cutout model={furniture.model} /></Picture>
      <span className="grid min-w-0 gap-2 text-[17px] leading-[1.15] low:gap-1 low:text-base low:leading-[1.15]">
        {/* nella finestra stretta un nome lungo si scrive più stretto, o andrebbe su tre righe (SC-183) */}
        <span className={cn(name.length > 18 && 'narrow:font-condensed', name.length > 24 && 'font-condensed')}>{name}</span>
        {/* il cartellino è già di un altro prodotto, o non c'è più: ciò che resta si vende, e altro non ne arriva */}
        {!assigned && <span className="text-base leading-tight font-normal text-muted-foreground">{words.oldShelf}</span>}
        <span className="flex items-center gap-2.5 font-normal whitespace-nowrap"><FillBar value={units} of={holds} className="min-w-8 flex-1" /><Filled text={words.filled({ units, holds })} units={count(units)} /></span>
      </span>
      <Icon of={ChevronRight} size={24} bold />
    </TileButton>
  )
}
/** «11 su 20», con i pezzi che ci sono più grandi. */
function Filled({ text, units }: { readonly text: string; readonly units: string }) {
  return <span className="text-muted-foreground tabular-nums"><b className="strong text-xl leading-none text-foreground">{units}</b>{text.slice(units.length)}</span>
}
