'use client'

import { cn } from 'cn'
import { LayoutGrid, PaintRoller } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { getFurniture, getStructure, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { FurnitureModel } from '@/shared/catalog'
import type { BuildItem, BuildPage, WallItem } from '@/shared/pages/build'
import { COMPANY_TINTS, TINTS } from '@/shared/tints'
import { bars, format, sayReason, tablet, type Language } from '@/text'
import { Cutout, Miniature } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { BUILD_CATEGORIES, useMemory, type BuildCategory } from '../memory'
import { Back, PageName, usePageName } from '../parts/back'
import { Button, leaveAfterClick } from '../parts/button'
import { Empty } from '../parts/empty'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { ShortName } from '../parts/product-tiles'
import { SearchField } from '../parts/search-field'
import { Tabs } from '../parts/tabs'
import { Catalog } from './grid'
import { ItemPage, type LeftFrom } from './item-page'
import { isSearch, sounds } from './search'

/** «Dipingi» è una tessera come le altre (SC-73), ma non si compra: è gratis (CO-112). */
type Item = BuildItem | WallItem | 'paint'

/** Tutto ciò che si può costruire: gli arredi, poi i pezzi di muro, e in fondo «Dipingi». */
const itemsOf = (page: BuildPage | null | undefined): readonly Item[] => (page ? [...page.items, ...page.walls, ...(page.walls.length ? ['paint' as const] : [])] : [])
/** Le luci stanno con le decorazioni (SC-73). Di una categoria che non ha ancora il suo tasto l'arredo si trova in «Tutto». */
function categoryOf(item: Item): (typeof BUILD_CATEGORIES)[number] | undefined {
  if (item === 'paint' || 'piece' in item) return 'structures'
  const { category } = getFurniture(item.model)
  return BUILD_CATEGORIES.find((id) => id === (category === 'lighting' ? 'decor' : category))
}
/** Se sta in quella categoria. In «Tutto» c'è tutto, anche i pezzi di muro. */
const isIn = (id: BuildCategory) => (item: Item): boolean => id === 'all' || categoryOf(item) === id
const nameIn = (item: Item, language: Language): string => (item === 'paint' ? tablet[language].build.words.surfaces : nameOf('piece' in item ? item.piece : item.model)[language])

/** L'immagine di ogni categoria: un arredo che le sta dentro. Se non c'è ancora, il primo che c'è. */
const PICTURES = {
  shelving: 'wall-shelf-large', refrigeration: 'fridge-double-door', produce: 'produce-stand-4', checkouts: 'checkout-compact', customerServices: 'cart-row', stockroom: 'storage-rack-small', decor: 'indoor-palm', outdoor: 'bicycle-rack', structures: 'structure-wall-with-window',
} as const satisfies Record<(typeof BUILD_CATEGORIES)[number], CatalogId>

const modelOf = (item: Item | undefined): CatalogId | undefined => (item === 'paint' || !item ? undefined : 'piece' in item ? item.piece : item.model)
const faceOf = (id: (typeof BUILD_CATEGORIES)[number], all: readonly Item[]): CatalogId => {
  const inside = all.filter(isIn(id)).map(modelOf)
  return inside.includes(PICTURES[id]) ? PICTURES[id] : inside.find((model) => model !== undefined) ?? PICTURES[id]
}

/** Nella testata del tablet c'è la ricerca (SC-70), anche dalla pagina di un arredo: scrivendo si torna all'elenco. */
export function BuildSearch() {
  const { controls, memory } = useShop(), [{ search, of }, keep] = useMemory(memory, 'build'), { words } = useTexts(tablet).build
  return (
    <>
      {!of && <Back />}
      <SearchField label={words.search} value={search} className="w-72.5" onChange={(value) => (of ? controls.go({ to: 'build', at: { search: value, of: null } }, null) : keep({ search: value }))} />
    </>
  )
}

/** «Costruisci»: le categorie (SC-73), e sotto gli arredi in tessere, in un catalogo che scorre. Cliccandone uno si apre la sua pagina (SC-75). */
export function BuildSection() {
  const shop = useShop(), [{ category: kept, search, of }, keep] = useMemory(shop.memory, 'build'), all = itemsOf(usePage<BuildPage>(shop, { page: 'build' })), language = useLanguage()
  // una categoria c'è quando contiene qualcosa: chi arriva su una ancora vuota vede tutto
  const category = all.length > 0 && !all.some(isIn(kept)) ? 'all' : kept
  // come si chiama l'elenco che si sta guardando: chi apre un arredo lo ritrova nel «‹»
  const { words: { nothing }, build: { words } } = useTexts(tablet), searching = isSearch(search), list = searching ? words.search : words[category], leftFromRef = useRef<CatalogId | null>(null)
  if (of) return <ItemPage model={of} leftFromRef={leftFromRef} home={{ name: list, go: () => keep({ of: null }) }} />
  // si cerca fra tutto, qualunque categoria si stesse guardando
  const seen = all.filter(searching ? (item) => sounds(search, nameIn(item, language), words[categoryOf(item) ?? 'all']) : isIn(category))
  return (
    <div className="flex h-full flex-col gap-3.5 low:gap-2.5">
      <Tabs
        size="stack" label={words.categories} chosen={searching ? 'all' : category}
        all={[{ id: 'all', name: words.all, icon: LayoutGrid }, ...BUILD_CATEGORIES.filter((id) => all.some(isIn(id))).map((id) => ({ id, name: words[id], picture: <Cutout model={faceOf(id, all)} /> }))]}
        onChoose={(id: BuildCategory) => keep({ category: id, search: '' })}
      />
      <PageName value={list}>{all.length > 0 && !seen.length ? <Empty>{nothing}</Empty> : <ItemList items={seen} list={searching ? 'search' : category} leftFromRef={leftFromRef} />}</PageName>
    </div>
  )
}

interface ItemListProps {
  readonly items: readonly Item[]
  /** Una categoria, o ciò che si cerca: ognuna si ritrova dov'era. */
  readonly list: BuildCategory | 'search'
  readonly leftFromRef: LeftFrom
}
function ItemList({ items, list, leftFromRef }: ItemListProps) {
  const { controls, memory, company } = useShop(), from = usePageName(), box = useRef<HTMLDivElement>(null), isThere = items.length > 0
  useLayoutEffect(() => {
    if (!isThere || leftFromRef.current === null) return
    box.current?.querySelector<HTMLElement>(`[data-model="${leftFromRef.current}"] button`)?.focus()
    leftFromRef.current = null
  }, [isThere, leftFromRef])
  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col">
      {isThere && (
        <Catalog key={list} columns="build" point={memory.point(`build ${list}`)}>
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
  // nella finestra larga ci sta anche «Scaffale industriale piccolo» scritto normale, ma non «Scaffale a ripiani indipendenti»
  const title = <ShortName most={23} className={name.length > 28 ? undefined : 'min-[1400px]:[font-family:inherit]'}>{name}</ShortName>
  return (
    <li data-model={model} className="tile grid grid-rows-[140px_auto_auto_44px] gap-1.75 p-2 pb-3 leading-[1.15] middling:grid-rows-[112px_auto_auto_44px] low:grid-rows-[96px_auto_auto_44px]">
      <div className={cn('grid *:h-full', isShort && '[&_[data-picture]>span]:opacity-75')}>{picture}</div>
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
  const { controls } = useShop(), language = useLanguage(), { buttons } = useTexts(tablet).build
  return (
    <BuildTile model={model} picture={<Miniature model={model} />} name={nameOf(model)[language]} about={aboutOf(getFurniture(model), language)} price={format[language].money(price)} isShort={!!can.buy} onOpen={onOpen}>
      {can.buy ? <Missing why={can.buy} /> : <Button onClick={() => controls.take(model, price)}>{buttons.buy}</Button>}
    </BuildTile>
  )
}
/** «2 × 1, fino a 2 prodotti»: quanti ne tiene, uno per ripiano (ME-13). Sul ripiano di una cassa ci sono solo le buste, e di lei conta la fila. */
function aboutOf({ width, depth, category, shelves }: FurnitureModel, language: Language): string {
  const { words } = tablet[language].build, size = format[language].measures(width, depth)
  return category === 'checkouts' ? words.oneLine : shelves > 0 ? `${size}, ${words.products({ products: shelves })}` : size
}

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
