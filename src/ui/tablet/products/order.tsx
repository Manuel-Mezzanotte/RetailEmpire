'use client'

import { cn } from 'cn'
import { Plus, ShoppingCart, Truck } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { OrderItem, OrderPage } from '@/shared/pages/order'
import { format, tablet } from '@/text'
import { Cutout, Miniature } from '../../game/miniature'
import { useShop, usePage } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory, type Remembered } from '../../memory'
import { Badge } from '../../parts/amount'
import { Back, PageName, usePageName } from '../../parts/back'
import { Button } from '../../parts/button'
import { Empty } from '../../parts/empty'
import { Icon } from '../../parts/icon'
import { PageGuard } from '../../parts/page-guard'
import { Photo } from '../../parts/picture'
import { SearchField } from '../../parts/search-field'
import { Quantity } from '../../parts/stepper'
import { Tabs } from '../../parts/tabs'
import { Catalog, CatalogTitle } from '../grid'
import { isSearch, sounds } from '../search'
import { groupName } from './groups'
import { ShownName } from './shown-name'
import { SentOrders } from './sent-orders'
import { CART, ToCart } from './to-cart'
import { useCart } from './use-cart'
import { useDepartments } from './use-departments'

const NONE: readonly OrderItem[] = []
/** Il tasto degli ordini inviati sta in fila con i reparti (SC-77). */
const SENT = 'sent'

/** «Ordina» (SC-77): in alto i reparti, gli ordini inviati e la ricerca; sotto i prodotti in tessere, e in fondo il carrello. */
export function Order({ page }: { readonly page: 'order' | 'sent' }) {
  const shop = useShop(), [{ group, search }, keep] = useMemory(shop.memory, 'products'), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const { items = NONE, sent = 0 } = usePage<OrderPage>(shop, { page: 'order' }) ?? {}, groups = [...new Set(items.map((item) => item.group))], open = groups.find((id) => id === group) ?? groups.at(0), searching = isSearch(search)
  const { box, goTo } = useDepartments(open, page === 'order' && items.length > 0 && !searching, (seen) => keep({ group: seen }))
  // cambiare reparto non è lasciare «Ordina»: il «‹» resta. Dagli ordini inviati invece si va altrove, e non serve più
  const choose = (at: Partial<Remembered['products']>): void => (at.page === page ? keep(at) : shop.controls.go({ to: 'products', at }, null))
  return (
    <div className="flex h-full flex-col gap-3.5 low:gap-2.5">
      <header className="flex shrink-0 items-center gap-3">
        <Back />
        <Tabs
          size="stack" label={words.groups} chosen={page === 'sent' ? SENT : searching ? null : open ?? null}
          all={[
            ...groups.map((id) => ({ id, name: groupName(id, language), picture: <Cutout model={pictureOf(id, items)} /> })),
            { id: SENT, name: buttons.sent, picture: <Photo of="truck" />, count: sent },
          ]}
          onChoose={(id) => {
            if (id === SENT) return choose({ page: 'sent' })
            choose({ page: 'order', group: id, search: '' })
            goTo()
          }}
        />
        {page === 'order' && <span className="ml-auto max-w-67.5 min-w-44 flex-1 [&>label]:w-full"><SearchField label={words.search} value={search} onChange={(value) => keep({ search: value })} /></span>}
      </header>
      <PageGuard key={page}>
        {page === 'sent' ? <PageName value={buttons.sent}><SentOrders /></PageName> : (
          // come si chiama ciò che si sta guardando: chi salta altrove lo ritrova nel «‹»
          <PageName value={open && !searching ? groupName(open, language) : buttons.order}>
            <div ref={box} className="flex min-h-0 flex-1 flex-col gap-3.5 low:gap-2.5"><Goods items={items} search={search} /></div>
          </PageName>
        )}
      </PageGuard>
    </div>
  )
}

/** L'immagine di un reparto è il suo primo prodotto. Gli spaghetti, sdraiati, si riconoscono poco: lì si prende il secondo. */
const pictureOf = (group: string, items: readonly OrderItem[]): CatalogId => {
  const [first, second] = items.filter((item) => item.group === group)
  return first.product === 'spaghetti' && second ? second.product : first.product
}

/** Tutti i prodotti, reparto dopo reparto, o quelli che si cercano; sotto, il carrello. */
function Goods({ items, search }: { readonly items: readonly OrderItem[]; readonly search: string }) {
  const { memory } = useShop(), language = useLanguage(), { words: { nothing } } = useTexts(tablet), cart = useCart(), searching = isSearch(search)
  const found = searching ? items.filter((item) => sounds(search, nameOf(item.product)[language], groupName(item.group, language))) : items
  return (
    <>
      {items.length > 0 && !found.length && <Empty>{nothing}</Empty>}
      {found.length > 0 && (
        // chi smette di cercare ritrova il catalogo dov'era
        <Catalog key={searching ? 'found' : 'all'} columns="order" point={searching ? undefined : memory.point('order')}>
          {found.flatMap((item, at) => {
            const isFirst = !searching && item.group !== found.at(at - 1)?.group || at === 0
            return [
              isFirst && at > 0 && <CatalogTitle key={item.group}>{groupName(item.group, language)}</CatalogTitle>,
              <ProductTile key={item.product} item={item} group={isFirst ? item.group : undefined} crates={cart.lines.find(({ product }) => product === item.product)?.crates ?? 0} onChange={(by) => cart.change(item.product, by)} />,
            ]
          })}
        </Catalog>
      )}
      {items.length > 0 && <CartBar cart={cart} />}
    </>
  )
}

interface ProductTileProps {
  readonly item: OrderItem
  /** Il suo reparto, se ne è il primo prodotto. */
  readonly group: string | undefined
  /** I suoi colli che sono già nel carrello. */
  readonly crates: number
  readonly onChange: (by: 1 | -1) => void
}

/** Un prodotto (SC-77). I colli si aggiungono e si tolgono qui; sull'immagine, i pezzi che sono già nel carrello. */
function ProductTile({ item: { product, crate, cost, have, coming, stock }, group, crates, onChange }: ProductTileProps) {
  const { fullMoney, count } = format[useLanguage()], { buttons, words } = useTexts(tablet).products, box = useRef<HTMLDivElement>(null), byKeys = useRef(false), inCart = crates > 0, isShort = (stock?.crates ?? 0) > 0
  // chi usa la tastiera resta qui anche quando «Aggiungi» lascia il posto al numero, e quando il numero lo lascia ad «Aggiungi»
  useLayoutEffect(() => {
    if (byKeys.current) box.current?.querySelector<HTMLElement>('button:last-of-type')?.focus()
    byKeys.current = false
  }, [inCart])
  const change = (by: 1 | -1): void => {
    byKeys.current = !!box.current?.contains(document.activeElement)
    onChange(by)
  }
  return (
    <li data-group={group} className="tile grid grid-rows-[108px_auto_auto_44px] gap-1.75 p-2 pb-3.25 leading-[1.15] low:grid-rows-[88px_auto_auto_42px]">
      <Miniature model={product}>{inCart && <Badge className="absolute top-0 right-0 py-0.75 tabular-nums">{words.units({ units: crates * crate })}</Badge>}</Miniature>
      <div className="flex items-baseline justify-between gap-1.5 px-1 text-lg leading-[1.15]">
        <ShownName product={product} className="after:absolute after:inset-x-0 after:top-0 after:h-29 low:after:h-24" />
        <b className="strong whitespace-nowrap">{fullMoney(cost)}</b>
      </div>
      <p className="flex gap-2 px-1 whitespace-nowrap text-muted-foreground">
        {/* in rosso se è «Da riordinare» (ME-70) */}
        <span className={cn('truncate', isShort && 'font-semibold text-loss')}>{words.have({ crate, have })}{isShort && <span className="sr-only">, {words.toReorder}</span>}</span>
        {coming > 0 && <b className="strong flex shrink-0 gap-1 text-foreground"><Icon of={Truck} size={18} /><span className="sr-only">{words.coming}</span>{count(coming)}</b>}
      </p>
      <div ref={box} data-again className="grid items-center">
        {inCart
          ? <Quantity size="large" value={crates} less={{ label: words.less({ product }), onClick: () => change(-1) }} more={{ label: words.more({ product }), onClick: () => change(1) }} className="px-0.5" />
          : <Button wide icon={Plus} label={words.first({ product })} onClick={() => change(1)} className="mx-0.5 h-10.5 w-auto">{buttons.add}</Button>}
      </div>
      {/* il Tab dopo «+»: chi ha finito di scegliere va a pagare */}
      {inCart && <ToCart className="inset-x-2 top-14 low:top-10" />}
    </li>
  )
}

/** Quante miniature si vedono nel carrello, prima del «+3». */
const SHOWN = 5

/** Il carrello in fondo. C'è anche quando è vuoto: se comparisse con il primo collo, il catalogo si stringerebbe sotto il mouse. */
function CartBar({ cart: { lines, bill } }: { readonly cart: ReturnType<typeof useCart> }) {
  const { controls } = useShop(), from = usePageName(), { fullMoney } = format[useLanguage()], { buttons, words } = useTexts(tablet).products, others = lines.length - SHOWN
  return (
    <div id={CART} className="tile mb-1 flex h-19 shrink-0 items-center gap-4 pr-2.25 pl-3.5 low:h-14">
      {lines.length === 0 ? <p className="text-lg text-muted-foreground">{words.emptyCart}</p> : (
        <>
          {lines.slice(0, SHOWN).map(({ product }) => <Miniature key={product} model={product} className="size-14.5 shrink-0 low:size-11" />)}
          {others > 0 && <b className="strong -ml-1 text-xl">+{others}</b>}
          <div className="mr-auto min-w-0 leading-tight"><b className="strong text-xl">{words.cart}</b><br /><span className="whitespace-nowrap text-muted-foreground">{words.inCart({ products: lines.length, crates: lines.reduce((sum, { crates }) => sum + crates, 0) })}</span></div>
          {bill && bill.crates > 0 && <div className="text-right leading-tight whitespace-nowrap"><b className="strong text-[28px] leading-none tracking-[-0.02em] tabular-nums low:text-2xl low:leading-none">{fullMoney(bill.total)}</b><br /><span className="text-muted-foreground">{words.withTransport}</span></div>}
          <Button tone="main" icon={ShoppingCart} onClick={() => controls.go({ to: 'products', at: { page: 'cart' } }, from)} className="mb-1.5 whitespace-nowrap low:min-h-10.5 low:py-0.5">{buttons.review}</Button>
        </>
      )}
    </div>
  )
}
