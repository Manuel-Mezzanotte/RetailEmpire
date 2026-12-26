'use client'

import { nameOf } from '@/catalog'
import type { OrderItem } from '@/shared/pages/order'
import { format, tablet } from '@/text'
import { Miniature } from '../../game/miniature'
import { ProductName } from '../../game/names'
import { useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back, usePageName } from '../../parts/back'
import { Button } from '../../parts/button'
import { Empty } from '../../parts/empty'
import { Info } from '../../parts/info'
import { SearchField } from '../../parts/search-field'
import { Box, Grid, GridPager, useGridPage } from '../grid'
import { isSearch, sounds } from '../search'
import { groupName } from './groups'
import { useCart } from './use-cart'

/** I prodotti di un reparto, o quelli che si cercano: allora si guarda fra tutti. Sotto, il carrello. */
export function ProductGrid({ items, group }: { readonly items: readonly OrderItem[]; readonly group: string | undefined }) {
  const { memory } = useShop(), [{ search, first }, keep] = useMemory(memory, 'products'), language = useLanguage(), { products: { words, info }, words: { nothing } } = useTexts(tablet), cart = useCart()
  const found = items.filter(isSearch(search) ? (item) => sounds(search, nameOf(item.product)[language], groupName(item.group, language)) : (item) => item.group === group), grid = useGridPage(found.length, first)
  return (
    <div className="flex h-full flex-col gap-between p-around">
      <header className="flex shrink-0 items-center gap-2">
        <Back />
        <SearchField label={words.search} value={search} onChange={(value) => keep({ search: value, first: 0 })} />
        <span className="ml-auto" />
        <GridPager grid={grid} onFirst={(next) => keep({ first: next })} />
        <Info about={words.crateCost}>{info.crateCost}</Info>
      </header>
      {items.length > 0 && !found.length && <Empty>{nothing}</Empty>}
      {found.length > 0 && (
        <Grid grid={grid} count={Math.min(grid.to, found.length) - grid.from}>
          {found.slice(grid.from, grid.to).map((item) => (
            <ProductBox key={item.product} item={item} crates={cart.lines.find(({ product }) => product === item.product)?.crates ?? 0} onAdd={() => cart.change(item.product, 1)} />
          ))}
        </Grid>
      )}
      <CartBar bill={cart.bill} />
    </div>
  )
}

/** Un prodotto (SC-77). `crates`: i suoi colli che sono già nel carrello. */
function ProductBox({ item: { product, crate, cost, have, coming }, crates, onAdd }: { readonly item: OrderItem; readonly crates: number; readonly onAdd: () => void }) {
  const language = useLanguage(), { buttons, words } = useTexts(tablet).products
  return (
    <Box
      picture={(
        <div className="relative grid">
          <Miniature model={product} />
          {crates > 0 && <span className="absolute top-1.5 right-1.5 rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold text-primary-foreground">{words.crates({ crates })}</span>}
        </div>
      )}
      foot={<><span className="text-lg font-semibold">{format[language].fullMoney(cost)}</span><Button size="small" onClick={onAdd}>{buttons.add}</Button></>}
    >
      <div className="font-semibold"><ProductName product={product} /></div>
      <p className="text-sm text-muted-foreground">{words.have({ crate, have, coming })}</p>
    </Box>
  )
}

/** «Carrello: 2 colli · 32,00 €». La riga c'è anche quando è vuoto: se comparisse con il primo collo, «+1 collo» scapperebbe da sotto il mouse. */
function CartBar({ bill }: Pick<ReturnType<typeof useCart>, 'bill'>) {
  const { controls } = useShop(), from = usePageName(), { buttons, words } = useTexts(tablet).products
  return (
    <footer className="flex h-10 shrink-0 items-center justify-between gap-4">
      {bill && bill.crates > 0 ? (
        <>
          <p className="text-lg font-semibold">{words.inCart(bill)}</p>
          <Button onClick={() => controls.go({ to: 'products', at: { page: 'cart' } }, from)}>{buttons.review}</Button>
        </>
      ) : bill && <p className="text-muted-foreground">{words.emptyCart}</p>}
    </footer>
  )
}
