'use client'

import { cn } from 'cn'
import { LayoutGrid, PaintRoller } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { BUILT_PHASE, fits, getFurniture, getGoods, getStructure, holds, nameOf, PAPER_BAGS, PRODUCTS } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { FurnitureModel, ProductModel } from '@/shared/catalog'
import type { BuildItem, BuildPage, Quote, WallItem } from '@/shared/pages/build'
import { COMPANY_TINTS, TINTS } from '@/shared/tints'
import { bars, format, furniture, sayReason, tablet, type Language } from '@/text'
import { Cutout, Miniature } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { BUILD_CATEGORIES, useMemory, type BuildCategory } from '../memory'
import { Badge } from '../parts/amount'
import { Back, PageName, usePageName, type WayBack } from '../parts/back'
import { Button, leaveAfterClick } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { Icon } from '../parts/icon'
import { Photo, Picture } from '../parts/picture'
import { ShortName } from '../parts/product-tiles'
import { Scroller } from '../parts/scroller'
import { Tabs } from '../parts/tabs'
import { Tile } from '../parts/tile'
import { Catalog } from './grid'

/** «Dipingi» è una tessera come le altre (SC-73), ma non si compra: è gratis (CO-112). */
type Item = BuildItem | WallItem | 'paint'

/** Tutto ciò che si può costruire: gli arredi, poi i pezzi di muro, e in fondo «Dipingi». */
const itemsOf = (page: BuildPage | null | undefined): readonly Item[] => (page ? [...page.items, ...page.walls, ...(page.walls.length ? ['paint' as const] : [])] : [])
/** Se sta in quella categoria. In «Tutto» c'è tutto, anche i pezzi di muro. */
const isIn = (id: BuildCategory) => (item: Item): boolean => id === 'all' || (item === 'paint' || 'piece' in item ? id === 'structures' : getFurniture(item.model).category === id)

/** L'immagine di ogni categoria: un arredo che c'è già dalla fase 1. */
const PICTURES = { shelving: 'wall-shelf-large', refrigeration: 'fridge-single-door', checkouts: 'checkout-compact', stockroom: 'storage-rack-small', structures: 'structure-door' } as const satisfies Record<(typeof BUILD_CATEGORIES)[number], CatalogId>

/** Le categorie dividono la testata con il saldo e l'ora: se il posto non basta lasciano le miniature, poi l'icona di «Tutto» e un po' di margine. */
const TABS = '@max-[823px]:[&_[data-picture]]:hidden @max-[823px]:[&_button]:px-3.25 @max-[619px]:gap-1.5 @max-[619px]:[&_button]:px-3 @max-[619px]:[&_svg]:hidden @max-[549px]:gap-1 @max-[549px]:[&_button]:px-2.5'

/** Le categorie (SC-73), nella testata del tablet. Una compare quando contiene qualcosa. */
export function BuildTabs() {
  const shop = useShop(), { controls, memory } = shop, [{ category, of }, keep] = useMemory(memory, 'build'), { words } = useTexts(tablet).build, items = itemsOf(usePage<BuildPage>(shop, { page: 'build' }))
  return (
    <div className="@container min-w-0 flex-1">
      <Tabs
        label={words.categories} chosen={category} className={TABS}
        all={[{ id: 'all', name: words.all, icon: LayoutGrid }, ...BUILD_CATEGORIES.filter((id) => items.some(isIn(id))).map((id) => ({ id, name: words[id], picture: <Cutout model={PICTURES[id]} /> }))]}
        // cambiare categoria non è lasciare l'elenco: il «‹» resta. Dalla pagina di un arredo invece si va altrove, e non serve più
        onChoose={(id: BuildCategory) => (of ? controls.go({ to: 'build', at: { category: id, search: '', of: null } }, null) : keep({ category: id, search: '' }))}
      />
    </div>
  )
}

/** «Costruisci»: gli arredi in tessere, in un catalogo che scorre. Cliccandone uno si apre la sua pagina (SC-75). */
export function BuildSection() {
  const shop = useShop(), [{ category, of }, keep] = useMemory(shop.memory, 'build'), page = usePage<BuildPage>(shop, { page: 'build' })
  // come si chiama l'elenco che si sta guardando: chi apre un arredo lo ritrova nel «‹»
  const { words } = useTexts(tablet).build, list = words[category], leftFromRef = useRef<CatalogId | null>(null)
  if (of) return <ItemPage model={of} leftFromRef={leftFromRef} home={{ name: list, go: () => keep({ of: null }) }} />
  return <PageName value={list}><ItemList items={itemsOf(page).filter(isIn(category))} category={category} leftFromRef={leftFromRef} /></PageName>
}

/** L'arredo da cui torna chi usa la tastiera: nell'elenco riparte da lì, e non dalla prima tessera. Dopo un clic è `null`: non resta scelto niente (SC-167). */
type LeftFrom = RefObject<CatalogId | null>

function ItemList({ items, category, leftFromRef }: { readonly items: readonly Item[]; readonly category: BuildCategory; readonly leftFromRef: LeftFrom }) {
  const { controls, memory, company } = useShop(), from = usePageName(), box = useRef<HTMLDivElement>(null), isThere = items.length > 0
  useLayoutEffect(() => {
    if (!isThere || leftFromRef.current === null) return
    box.current?.querySelector<HTMLElement>(`[data-model="${leftFromRef.current}"] button`)?.focus()
    leftFromRef.current = null
  }, [isThere, leftFromRef])
  return (
    <div ref={box} className="flex h-full flex-col gap-3.5 low:gap-2.5">
      <Back named className="self-start" />
      {isThere && (
        // un'altra categoria è un altro catalogo, e ognuno si ritrova dov'era
        <Catalog key={category} columns="build" point={memory.point(`build ${category}`)}>
          {items.map((item) => item === 'paint' ? <PaintTile key={item} onPaint={() => controls.paint([], company.main, from)} />
            : 'piece' in item ? <WallTile key={item.piece} item={item} />
            : <ItemTile key={item.model} item={item} onOpen={() => controls.go({ to: 'build', at: { of: item.model } }, from)} />)}
        </Catalog>
      )}
    </div>
  )
}

interface BuildTileProps {
  /** Se ha una pagina: tornando la si ritrova da qui. */
  readonly model?: CatalogId
  readonly picture: ReactNode
  readonly name: string
  /** Quanto è grande, e quanti prodotti tiene. */
  readonly about: string
  readonly price: string
  /** I soldi non bastano: il prezzo è grigio. */
  readonly isShort?: boolean
  /** «Compra», o quanto manca. */
  readonly children: ReactNode
  /** Cliccandola, tranne il pulsante, si apre la sua pagina. */
  readonly onOpen?: () => void
}
/** Una tessera del catalogo (SC-74). */
function BuildTile({ model, picture, name, about, price, isShort = false, children, onOpen }: BuildTileProps) {
  // nella finestra larga ci sta anche «Scaffale industriale piccolo» scritto normale
  const title = <ShortName most={25} className="min-[1400px]:[font-family:inherit]">{name}</ShortName>
  return (
    <li data-model={model} className="tile grid grid-rows-[140px_auto_auto_44px] gap-1.75 p-2 pb-3 leading-[1.15] middling:grid-rows-[112px_auto_auto_44px] low:grid-rows-[96px_auto_auto_44px]">
      {picture}
      <div className="min-w-0 px-1.25 text-lg leading-[1.15]">
        {onOpen ? (
          <button
            type="button"
            // tutta la tessera si clicca, ma il nome resta un pulsante solo per chi usa Tab
            className="-my-1.5 block w-full cursor-pointer py-1.5 text-left after:absolute after:inset-0 after:rounded-[18px]"
            onClick={(event) => {
              leaveAfterClick(event)
              onOpen()
            }}
          >
            {title}
          </button>
        ) : title}
      </div>
      <p className="truncate px-1.25 text-muted-foreground">{about}</p>
      <div className="flex items-center justify-between gap-2 pr-0.75 pl-1.25"><b className={cn('strong text-[22px] tracking-[-0.02em] whitespace-nowrap', isShort && 'text-[#8295ad]')}>{price}</b><span className="relative z-1">{children}</span></div>
    </li>
  )
}

/** Un arredo. «Compra» lo mette subito in mano (CO-40); senza i soldi, al suo posto si legge quanto manca (SO-65). */
function ItemTile({ item: { model, price, can }, onOpen }: { readonly item: BuildItem; readonly onOpen: () => void }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(tablet).build, most = mostIn(getFurniture(model))
  return (
    <BuildTile model={model} picture={<Miniature model={model}>{most > 0 && <Badge className="absolute top-0 right-0 py-0.75 tabular-nums">{words.upTo({ units: most })}</Badge>}</Miniature>} name={nameOf(model)[language]} about={aboutOf(getFurniture(model), language)} price={format[language].money(price)} isShort={!!can.buy} onOpen={onOpen}>
      {can.buy ? <Missing why={can.buy} /> : <Button onClick={() => controls.take(model, price)}>{buttons.buy}</Button>}
    </BuildTile>
  )
}
/** «2 × 1, fino a 2 prodotti»: quanti ne tiene, uno per ripiano (ME-13). Sul ripiano di una cassa ci sono solo le buste, e di lei conta la fila. */
function aboutOf({ width, depth, category, shelves }: FurnitureModel, language: Language): string {
  const { words } = tablet[language].build, size = format[language].measures(width, depth)
  return category === 'checkouts' ? words.oneLine : shelves > 0 ? `${size}, ${words.products({ products: shelves })}` : size
}

/** Quanti pezzi tiene al massimo, su tutti i suoi ripiani, con il prodotto che ingombra meno. Una cassa tiene solo le buste, e non lo dice. */
function mostIn(model: FurnitureModel): number {
  return model.shelves * Math.max(0, ...goodsFor(model).map((product) => holds(model, product)))
}
/** I prodotti che ci vanno, fra quelli che ci sono già. */
const goodsFor = (model: FurnitureModel): readonly ProductModel[] => PRODUCTS.filter((product) => product.phase <= BUILT_PHASE && fits(model, product))

/** «ti mancano 360 €». Se il motivo è un altro, si legge quello. */
function Missing({ why }: { readonly why: NonNullable<BuildItem['can']['buy']> }) {
  const language = useLanguage(), { words } = useTexts(tablet).build
  if (why.code === 'impossible') return null
  return (
    <span className="block text-right leading-[1.05] text-muted-foreground">
      {why.code === 'money.short' ? <>{words.missing(why)}<br /><b className="strong whitespace-nowrap text-foreground">{format[language].money(why.missing)}</b></> : sayReason(why, language)}
    </span>
  )
}

/** Un pezzo di muro: non ha una pagina, e con «Metti» lo si ha in mano, con la barra dei muri (SC-44). Se i soldi non bastano nemmeno per cambiare un muro che c’è, si legge quanto manca (SO-14). */
function WallTile({ item: { piece, price, can } }: { readonly item: WallItem }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(tablet).build, { free } = useTexts(bars).placing.words
  return (
    <BuildTile picture={<Miniature model={piece} />} name={nameOf(piece)[language]} about={words.cells({ cells: getStructure(piece).width ?? 1 })} price={price === 0 ? free : format[language].money(price)} isShort={!!can.buy}>
      {can.buy ? <Missing why={can.buy} /> : <Button onClick={() => controls.buildWall(piece, price)}>{buttons.place}</Button>}
    </BuildTile>
  )
}

/** «Dipingi», con il suo rullo al posto della miniatura (SC-51). */
function PaintTile({ onPaint }: { readonly onPaint: () => void }) {
  const { words } = useTexts(tablet).build, { free } = useTexts(bars).placing.words, { name } = useTexts(bars).paint.words
  return (
    <BuildTile picture={<Picture><Icon of={PaintRoller} size={56} /></Picture>} name={words.surfaces} about={words.tints({ tints: TINTS.length - COMPANY_TINTS.length + 2 })} price={free}>
      <Button onClick={onPaint}>{name}</Button>
    </BuildTile>
  )
}

interface ItemPageProps {
  readonly model: CatalogId
  /** L'elenco che sta sotto: ci si torna riaprendo il tablet, quando non si sa più da dove si veniva. */
  readonly home: WayBack
  readonly leftFromRef: LeftFrom
}

/** La pagina di un arredo, prima di comprarlo (SC-75): a che cosa serve, quanto contiene, dove va, quando arriva. */
function ItemPage({ model, home, leftFromRef }: ItemPageProps) {
  const shop = useShop(), language = useLanguage(), page = usePage<BuildPage>(shop, { page: 'build', of: model }), entry = getFurniture(model)
  const { placing } = useTexts(bars), quote = page?.quote, inside = contentsOf(entry, language), box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const { current } = box
    // mentre la pagina se ne va, il «‹» premuto con Invio ha ancora la tastiera; dopo un clic invece non ce l'ha nessuno
    return () => { leftFromRef.current = current?.contains(document.activeElement) ? model : null }
  }, [leftFromRef, model])
  return (
    <div ref={box} className="flex h-full flex-col gap-4 low:gap-3">
      <header className="flex shrink-0 items-center gap-3">
        <Back home={home} />
        <h2 className="strong truncate pl-1 text-[27px] leading-[1.1]">{nameOf(model)[language]}</h2>
        <span className="shrink-0 text-lg text-muted-foreground">{format[language].measures(entry.width, entry.depth)}</span>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 pb-1.75 narrow:gap-3">
        <Tile className="p-2.25"><Miniature model={model} large className="h-full" /></Tile>
        <div className="flex min-h-0 flex-col gap-3.5 low:gap-2.5">
          <Scroller className="flex flex-col gap-3.5 pr-0 [scrollbar-gutter:auto] low:gap-2.5">
            <Tile className="shrink-0 p-4.5 text-xl leading-snug low:p-3.5 low:text-lg low:leading-snug">{furniture[language][model]}</Tile>
            {inside && <Fact picture={inside.product && <Cutout model={inside.product} />}>{inside.text}</Fact>}
            {quote && <Fact picture={<Photo of={quote.goes === 'sales' ? 'floor' : 'stockroom'} />}>{sayReason({ code: 'place.wrongRoom', needs: quote.goes }, language)}</Fact>}
            {quote && <Fact picture={<Photo of="truck" />}>{quote.delivery > 0 ? placing.words.arrives(quote) : placing.words.atOnce}</Fact>}
          </Scroller>
          {quote && <Purchase quote={quote} onBuy={() => shop.controls.take(model, quote.price)} />}
        </div>
      </div>
    </div>
  )
}
const Fact = ({ picture, children }: { readonly picture: ReactNode; readonly children: string }) => (
  <Tile className="flex shrink-0 items-center gap-3.5 p-2 pr-4 text-lg leading-tight font-semibold"><Picture className="h-16.5 w-25 shrink-0 low:h-12 low:w-18">{picture}</Picture>{children}</Tile>
)

/** Il prezzo, che cosa resta dopo, e «Compra»; o quanto manca. Invio preme «Compra» (SC-165). */
function Purchase({ quote: { price, after, can }, onBuy }: { readonly quote: Quote; readonly onBuy: () => void }) {
  const { money } = format[useLanguage()], { buttons } = useTexts(tablet).build, { words } = useTexts(tablet).products
  useKeys('panel', (event) => enterPresses(event, can.buy ? undefined : { text: buttons.buy, onClick: onBuy }))
  return (
    <Tile className="flex min-h-22 shrink-0 items-center justify-between gap-4 py-2.5 pr-3.5 pl-4.5 low:min-h-18 low:py-1.5">
      <p className="leading-tight whitespace-nowrap"><b className={cn('strong text-[34px] leading-none tracking-[-0.03em]', can.buy && 'text-[#8295ad]')}>{money(price)}</b>{after !== null && <><br /><span className="text-muted-foreground">{words.after} <b className="strong text-gain">{money(after)}</b></span></>}</p>
      {can.buy ? <Missing why={can.buy} /> : <Button tone="main" className="mb-1.5" onClick={onBuy}>{buttons.buy}</Button>}
    </Tile>
  )
}

/** Quanto contiene, con un prodotto che ci va, fra quelli più richiesti: «10 ripiani · Uova 8 l'uno». Una cassa ha solo le buste. */
function contentsOf(model: FurnitureModel, language: Language): { readonly text: string; readonly product: CatalogId } | null {
  const { words } = tablet[language].build, { shelves, category } = model, bags = getGoods(PAPER_BAGS)
  if (category === 'checkouts' && fits(model, bags)) return { text: words.bags({ units: shelves * holds(model, bags) }), product: PAPER_BAGS }
  const example = goodsFor(model).toSorted(byDemand)[0]
  if (!example) return null
  const amount = { product: example.id, units: holds(model, example) }
  return { text: category === 'stockroom' ? words.modules({ shelves, ...amount }) : shelves === 1 ? words.shelf(amount) : words.shelves({ shelves, ...amount }), product: example.id }
}
const DEMAND = ['high', 'medium', 'low'] as const
const byDemand = (a: ProductModel, b: ProductModel): number => DEMAND.indexOf(a.demand) - DEMAND.indexOf(b.demand)
