'use client'

import { ChevronLeft, MapPin, Package, Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { BUILT_PHASE, fits, getFurniture, getGoods, holds, nameOf, PAPER_BAGS, PRODUCTS } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { FurnitureModel, ProductModel } from '@/shared/catalog'
import type { BuildItem, BuildPage } from '@/shared/pages/build'
import type { Reason } from '@/shared/reasons'
import { bars, format, furniture, sayReason, tablet, type Language } from '@/text'
import { Miniature } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { useMemory, type BuildCategory } from '../memory'
import { Button, leaveAfterClick } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { Icon } from '../parts/icon'
import { Pager } from '../parts/pager'
import { Scroller } from '../parts/scroller'
import { SearchField } from '../parts/search-field'
import { gridFor, useWindowSize } from '../window-size'

/** Le categorie con dentro qualcosa, dall'alto (SC-73): una compare quando contiene qualcosa. */
const CATEGORIES: readonly Exclude<BuildCategory, 'all'>[] = ['shelving', 'refrigeration', 'checkouts', 'stockroom']

/** «Costruisci»: a sinistra le categorie, a destra gli arredi in riquadri, a pagine. Cliccandone uno si apre la sua pagina (SC-75). */
export function BuildSection() {
  const shop = useShop(), [{ category, search, first, of }, keep] = useMemory(shop.memory, 'build'), language = useLanguage()
  const { words } = useTexts(tablet).build, page = usePage<BuildPage>(shop, { page: 'build' })
  if (of) return <ItemPage model={of} back={words[category]} onBack={() => keep({ of: null })} />
  const items = page?.items ?? [], found = search.trim() === '' ? items.filter(({ model }) => category === 'all' || getFurniture(model).category === category) : items.filter(({ model }) => sounds(search, nameOf(model)[language]))
  return (
    <div className="flex h-full">
      <nav aria-label={words.categories} className="flex w-categories shrink-0 flex-col gap-1 overflow-y-auto overscroll-contain border-r border-border p-3">
        {(['all', ...CATEGORIES.filter((id) => items.some(({ model }) => getFurniture(model).category === id))] as const).map((id) => (
          <CategoryButton key={id} chosen={search.trim() === '' && category === id} onClick={() => keep({ category: id, search: '', first: 0 })}>{words[id]}</CategoryButton>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <header className="flex shrink-0 items-center justify-between gap-4">
          <SearchField label={words.search} value={search} onChange={(value) => keep({ search: value, first: 0 })} />
          {page && <p className="text-muted-foreground">{words.items({ items: found.length })}</p>}
        </header>
        {page && found.length === 0 && <p className="grid flex-1 place-content-center">{words.nothing}</p>}
        {found.length > 0 && <ItemGrid items={found} first={first} onFirst={(next) => keep({ first: next })} onOpen={(model) => keep({ of: model })} />}
      </div>
    </div>
  )
}

/** Se il nome contiene ciò che si cerca, senza badare a maiuscole e accenti. */
function sounds(search: string, name: string): boolean {
  const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
  return plain(name).includes(plain(search.trim()))
}

function CategoryButton({ children, chosen, onClick }: { readonly children: ReactNode; readonly chosen: boolean; readonly onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={chosen || undefined}
      className="min-h-10 cursor-pointer rounded-xl px-3 py-1.5 text-left font-semibold transition-colors hover:bg-accent aria-current:bg-primary aria-current:text-primary-foreground"
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {children}
    </button>
  )
}

interface ItemGridProps {
  readonly items: readonly BuildItem[]
  /** Il primo riquadro da vedere: resta quello anche se si allarga la finestra, e in una pagina ne entrano di più. */
  readonly first: number
  readonly onFirst: (first: number) => void
  readonly onOpen: (model: CatalogId) => void
}

function ItemGrid({ items, first, onFirst, onOpen }: ItemGridProps) {
  const { columns, rows } = gridFor(useWindowSize()), perPage = columns * rows, pages = Math.ceil(items.length / perPage)
  const page = Math.min(Math.floor(first / perPage), pages - 1), shown = items.slice(page * perPage, (page + 1) * perPage), used = Math.ceil(shown.length / columns)
  return (
    <>
      <Scroller>
        <ul
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            // ogni riquadro ha tre righe, in fila con quelle dei vicini: l'immagine, il nome con le misure, il prezzo. Lo spazio che avanza va all'immagine
            gridTemplateRows: `repeat(${used}, minmax(var(--spacing-miniature), 1fr) auto auto)`,
            // una pagina a metà ne riempie solo metà: i riquadri sono grandi uguali in ogni categoria (0,75 rem è lo spazio fra uno e l'altro)
            minHeight: `calc((100% + 0.75rem) * ${used / rows} - 0.75rem)`,
          }}
        >
          {shown.map((item) => <Box key={item.model} item={item} onOpen={() => onOpen(item.model)} />)}
        </ul>
      </Scroller>
      <footer className="flex shrink-0 justify-end empty:hidden"><Pager page={page} pages={pages} onPage={(next) => onFirst(next * perPage)} /></footer>
    </>
  )
}

/** Il riquadro di un arredo (SC-74). Cliccandolo si apre la sua pagina; «Compra» invece lo mette subito in mano (CO-40). */
function Box({ item, onOpen }: { readonly item: BuildItem; readonly onOpen: () => void }) {
  const { controls } = useShop(), language = useLanguage(), { width, depth } = getFurniture(item.model), { money, measures } = format[language]
  return (
    <li className="relative row-span-3 grid grid-rows-subgrid gap-y-0 rounded-2xl border border-border bg-card p-3 text-card-foreground transition-[box-shadow,border-color] hover:border-input hover:shadow-md">
      <Miniature model={item.model} />
      <div className="mt-2">
        <button
          type="button"
          // tutto il riquadro si clicca, ma il nome resta un pulsante solo per chi usa Tab
          className="cursor-pointer text-left font-semibold text-balance after:absolute after:inset-0 after:rounded-2xl"
          onClick={(event) => {
            leaveAfterClick(event)
            onOpen()
          }}
        >
          {nameOf(item.model)[language]}
        </button>
        <p className="text-sm text-muted-foreground">{measures(width, depth)}</p>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
        <span className="text-lg font-semibold">{money(item.price)}</span>
        <Buy item={item} onBuy={() => controls.take(item.model, item.price)} />
      </div>
    </li>
  )
}

/** «Compra», o al suo posto quanto manca (SO-65). */
function Buy({ item, onBuy }: { readonly item: Pick<BuildItem, 'can'>; readonly onBuy: () => void }) {
  const { buttons } = useTexts(tablet).build, language = useLanguage(), why = item.can.buy
  if (why) return why.code !== 'impossible' && <Missing why={why} language={language} />
  return <span className="relative z-1"><Button onClick={onBuy}>{buttons.buy}</Button></span>
}
function Missing({ why, language }: { readonly why: Exclude<Reason, { code: 'impossible' }>; readonly language: Language }) {
  return <span className="text-sm text-urgent">{sayReason(why, language)}</span>
}

interface ItemPageProps {
  readonly model: CatalogId
  /** Il nome di dove si torna: la categoria da cui si veniva. */
  readonly back: string
  readonly onBack: () => void
}

/** La pagina di un arredo, prima di comprarlo (SC-75): a che cosa serve, quanto contiene, dove va, quando arriva. */
function ItemPage({ model, back, onBack }: ItemPageProps) {
  const shop = useShop(), language = useLanguage(), page = usePage<BuildPage>(shop, { page: 'build', of: model }), entry = getFurniture(model)
  const { money, measures } = format[language], { placing } = useTexts(bars), quote = page?.quote, inside = contentsOf(entry, language)
  const buy = (): void => { if (quote) shop.controls.take(model, quote.price) }
  // Invio preme il pulsante principale (SC-165)
  useKeys('panel', (event) => enterPresses(event, quote && !quote.can.buy ? { text: '', onClick: buy } : undefined))
  return (
    <div className="flex h-full flex-col p-4">
      <button type="button" onClick={onBack} className="mb-3 flex min-h-9 w-fit cursor-pointer items-center gap-1 rounded-lg pr-3 pl-1 font-semibold text-primary transition-colors hover:bg-accent">
        <Icon of={ChevronLeft} />{back}
      </button>
      <div className="flex min-h-0 flex-1 gap-6">
        <Miniature model={model} large className="h-full max-h-96 w-2/5 shrink-0 self-start" />
        <div className="flex min-w-0 flex-1 flex-col">
          <Scroller>
            <h2 className="text-2xl font-semibold text-balance">{nameOf(model)[language]}</h2>
            <p className="mt-0.5 text-muted-foreground">{measures(entry.width, entry.depth)}</p>
            <p className="mt-3 max-w-prose text-lg">{furniture[language][model]}</p>
            <ul className="mt-5 flex flex-col gap-3">
              {inside && <Fact icon={Package}>{inside}</Fact>}
              {quote && <Fact icon={MapPin}>{sayReason({ code: 'place.wrongRoom', needs: quote.goes }, language)}</Fact>}
              {quote && <Fact icon={Truck}>{quote.delivery > 0 ? placing.words.arrives(quote) : placing.words.atOnce}</Fact>}
            </ul>
          </Scroller>
          {quote && (
            <footer className="mt-4 flex shrink-0 items-center justify-end gap-5 border-t border-border pt-4">
              <span className="text-lg font-semibold">{quote.after === null ? money(quote.price) : placing.words.price({ price: quote.price, after: quote.after })}</span>
              <Buy item={quote} onBuy={buy} />
            </footer>
          )}
        </div>
      </div>
    </div>
  )
}

function Fact({ icon, children }: { readonly icon: typeof Package; readonly children: ReactNode }) {
  return <li className="flex items-center gap-3"><span className="text-primary"><Icon of={icon} size={22} /></span>{children}</li>
}

/** Quanto contiene, con un prodotto che ci va, fra quelli più richiesti: «10 ripiani · Uova 8 l'uno». Una cassa ha solo le buste. */
function contentsOf(model: FurnitureModel, language: Language): string | null {
  const { words } = tablet[language].build, { shelves, category } = model, bags = getGoods(PAPER_BAGS)
  if (category === 'checkouts' && fits(model, bags)) return words.bags({ units: shelves * holds(model, bags) })
  const example = PRODUCTS.filter((product) => product.phase <= BUILT_PHASE && fits(model, product)).toSorted(byDemand)[0]
  if (!example) return null
  const amount = { product: example.id, units: holds(model, example) }
  if (category === 'stockroom') return words.modules({ shelves, ...amount })
  return shelves === 1 ? words.shelf(amount) : words.shelves({ shelves, ...amount })
}
const DEMAND = ['high', 'medium', 'low'] as const
const byDemand = (a: ProductModel, b: ProductModel): number => DEMAND.indexOf(a.demand) - DEMAND.indexOf(b.demand)
