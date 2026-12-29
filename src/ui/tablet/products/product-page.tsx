'use client'

import type { ReactNode } from 'react'
import { getGoods, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { ProductPage as Page, ProductShelf } from '@/shared/pages/product'
import { format, tablet } from '@/text'
import { placeName } from '../../cards/chosen-name'
import { PriceTag } from '../../finance/price-tag'
import { CommandButton } from '../../game/command-button'
import { Miniature } from '../../game/miniature'
import { ThingName } from '../../game/names'
import { usePage, useShop } from '../../game/shop'
import { useKeys } from '../../keys'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back, PageName } from '../../parts/back'
import { Button } from '../../parts/button'
import { enterPresses } from '../../parts/choice'
import { Scroller } from '../../parts/scroller'
import { groupName, groupOf } from './groups'
import { withCrate } from './use-cart'

/**
 * La pagina di un prodotto (SC-84): dov'è la merce, con «Ordina», e i suoi ripiani, con «Rifornisci tutti». Le buste di carta ne hanno una
 * uguale, con le casse al posto dei ripiani. Se non ci si è arrivati da un'altra pagina, «‹» porta al suo reparto in «Ordina».
 */
export function ProductPage({ product }: { readonly product: CatalogId }) {
  const shop = useShop(), page = usePage<Page>(shop, { page: 'product', of: product }), language = useLanguage(), name = nameOf(product)[language], group = groupOf(product)
  return (
    <PageName value={name}>
      <div className="flex h-full flex-col gap-between p-around">
        <header className="flex shrink-0 items-center gap-3">
          <Back home={{ name: groupName(group, language), go: () => shop.controls.go({ to: 'products', at: { page: 'order', group, search: '', first: 0 } }, null) }} />
          <h2 className="text-lg font-semibold">{name}</h2>
        </header>
        <div className="flex min-h-0 flex-1 gap-between">
          <Miniature model={product} large className="w-1/4 shrink-0 rounded-2xl" />
          <Goods product={product} page={page ?? null} />
          <div className="flex min-w-0 flex-1 flex-col gap-between">
            <Shelves product={product} page={page ?? null} />
            {page?.price && <PriceTag product={product} tag={page.price} />}
          </div>
        </div>
      </div>
    </PageName>
  )
}

interface PartProps {
  readonly product: CatalogId
  /** `null`: i numeri non sono ancora arrivati. */
  readonly page: Page | null
}

/** Dov'è la merce, nell'ordine di ME-09. In mano e con i clienti si legge solo se ce n'è (ME-10): chi somma ritrova tutto ciò che ha pagato. */
function Goods({ product, page }: PartProps) {
  const { controls, memory } = useShop(), [{ lines }, keep] = useMemory(memory, 'cart'), { buttons, words } = useTexts(tablet).products, name = nameOf(product)[useLanguage()]
  const order = (): void => {
    // chi preme «Ordina» qui ha già scelto che cosa: nel carrello lo trova
    if (!lines.some((line) => line.product === product)) keep({ lines: withCrate(lines, product, 1) })
    controls.go({ to: 'products', at: { page: 'cart' } }, name)
  }
  // la merce rimasta di un prodotto che non è ancora aperto si vende, ma non si riordina (decisione 83)
  const canOrder = page?.can.order === null
  useKeys('panel', (event) => enterPresses(event, canOrder ? { text: buttons.order, onClick: order } : undefined))
  return (
    <Part title={words.where} foot={canOrder && <Button onClick={order}>{buttons.order}</Button>}>
      {page && (
        <dl>
          <Amount name={words.coming} units={page.coming.reduce((sum, { units }) => sum + units, 0)}>
            {page.coming.map(({ units, arrives }) => <p key={arrives} className="text-sm text-muted-foreground">{words.arriving({ units, arrives, now: page.at })}</p>)}
          </Amount>
          <Amount name={words.atDock} units={page.dock} />
          <Amount name={words.inStockroom} units={page.stockroom} />
          <Amount name={isSupply(product) ? words.atCheckouts : words.displayed} units={page.displayed} />
          {page.carried > 0 && <Amount name={words.carried({ units: page.carried })} units={page.carried} />}
          {page.withCustomers > 0 && <Amount name={words.withCustomers({ units: page.withCustomers })} units={page.withCustomers} />}
          {page.soldToday !== null && <Amount name={words.soldToday({ units: page.soldToday })} units={page.soldToday} />}
          {page.soldInWeek !== null && <Amount name={words.soldInWeek({ units: page.soldInWeek })} units={page.soldInWeek} />}
        </dl>
      )}
    </Part>
  )
}

/** I suoi ripiani in sala; per le buste, le casse. Ognuno apre il suo arredo, già lì. */
function Shelves({ product, page }: PartProps) {
  const { buttons, words } = useTexts(tablet).products, ofCheckouts = isSupply(product)
  return (
    <Part
      title={ofCheckouts ? words.checkouts : words.shelves}
      foot={page && <CommandButton whyAbove tone="quiet" can={page.can.restock} command={{ do: 'owner.work', work: { kind: 'restockProduct', product } }}>{buttons.restockAll}</CommandButton>}
    >
      {page && (page.shelves.length > 0
        ? <ul>{page.shelves.map((shelf) => <Shelf key={`${shelf.furniture.id} ${shelf.shelf}`} shelf={shelf} />)}</ul>
        : <p className="text-muted-foreground">{ofCheckouts ? words.noCheckout : words.noShelf}</p>)}
    </Part>
  )
}
function Shelf({ shelf: { furniture, shelf, units, holds, assigned } }: { readonly shelf: ProductShelf }) {
  const language = useLanguage(), { words } = useTexts(tablet).products
  // qui il cartellino è già di un altro prodotto, o non c'è più: ciò che resta si vende, e altro non ne arriva
  const about = [placeName(furniture.model, shelf, language), assigned ? '' : words.oldShelf].filter(Boolean).join(' · ')
  return (
    <li className="flex items-center gap-4 border-b border-border py-2 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="font-semibold"><ThingName of={furniture} shelf={shelf} /></div>
        {about && <p className="text-sm text-muted-foreground">{about}</p>}
      </div>
      <span className="shrink-0 font-semibold tabular-nums">{format[language].filled(units, holds)}</span>
    </li>
  )
}
/** Un materiale, come le buste: non si vende, e sta alle casse (ME-111). */
const isSupply = (product: CatalogId): boolean => getGoods(product).department === null

/** Un riquadro della pagina: il titolo, ciò che si legge, che scorre se non ci sta, e in fondo che cosa si può fare. */
function Part({ title, children, foot }: { readonly title: string; readonly children: ReactNode; readonly foot: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-1 shrink-0 font-semibold">{title}</h3>
      <Scroller>{children}</Scroller>
      <footer className="mt-3 flex min-h-9 shrink-0 justify-end">{foot}</footer>
    </section>
  )
}
function Amount({ name, units, children }: { readonly name: string; readonly units: number; readonly children?: ReactNode }) {
  return (
    <div className="border-b border-border py-2 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <dt>{name}</dt>
        <dd className={units === 0 ? 'text-muted-foreground tabular-nums' : 'font-semibold tabular-nums'}>{format[useLanguage()].count(units)}</dd>
      </div>
      {children}
    </div>
  )
}
