'use client'

import { useEffect, useState } from 'react'
import { PAPER_BAGS } from '@/catalog'
import type { Id } from '@/shared/basics'
import type { CheckoutPage } from '@/shared/pages/checkout'
import type { FurniturePage } from '@/shared/pages/furniture'
import type { ParcelPage } from '@/shared/pages/parcel'
import type { ProductPage } from '@/shared/pages/product'
import { bars, manual, manualPage } from '@/text'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { useMemory } from '../memory'
import { Back } from '../parts/back'
import { Empty } from '../parts/empty'
import { SearchField } from '../parts/search-field'
import { Categories, CategoryButton } from '../tablet/categories'
import { isSearch } from '../tablet/search'
import { Answer } from './answer'
import { listed, sectionsOf } from './find'
import { Questions } from './questions'
import { entryOfFurniture, mostInNeed, placeOf } from './where'

/** Il manuale (SC-157): a sinistra gli argomenti, in alto la ricerca, e una voce per volta. */
export function ManualSection() {
  const { memory } = useShop(), [{ of }] = useMemory(memory, 'manual')
  return of === null ? <Manual /> : <Choosing of={of} />
}

/** Si aveva davanti la scheda di un arredo: la sua pagina dice che cos'è, e quindi quale voce aprire. Arriva subito. */
function Choosing({ of }: { readonly of: Id }) {
  const shop = useShop(), page = usePage<FurniturePage | CheckoutPage | ParcelPage>(shop, { page: 'furniture', of })
  useEffect(() => { if (page !== undefined) shop.memory.keep('manual', page ? entryOfFurniture(page) : { of: null }) }, [shop, page])
  return null
}

/** La cassa in cui porta «Portami lì». Le casse del negozio le dice la pagina delle buste: ognuna ha il suo ripiano (ME-112). */
function useCheckout(): Id | null {
  const { rules } = useShop(), shelves = usePage<ProductPage>(useShop(), { page: 'product', of: PAPER_BAGS })?.shelves ?? [], ids = [...new Set(shelves.map(({ furniture }) => furniture.id))].join(' ')
  const [pages, setPages] = useState<ReadonlyMap<Id, CheckoutPage | null>>(new Map())
  useEffect(() => {
    const watching = ids.split(' ').filter(Boolean).map(Number).map((of) => rules.watch<CheckoutPage>({ page: 'furniture', of }, (page) => setPages((now) => new Map(now).set(of, page))))
    return () => watching.forEach(({ stop }) => stop())
  }, [rules, ids])
  return mostInNeed(ids.split(' ').flatMap((id) => pages.get(Number(id)) ?? []))
}

function Manual() {
  const shop = useShop(), { controls, memory } = shop, entries = manual[useLanguage()], [{ entry, search }, keep] = useMemory(memory, 'manual')
  const { words } = useTexts(manualPage), { sections } = useTexts(bars), open = entries.find(({ id }) => id === entry) ?? entries[0]
  const checkout = useCheckout()
  const found = listed(entries, open, search), shown = found.includes(open) ? open : found.at(0), read = (id: string): void => keep({ entry: id })
  return (
    <div className="flex h-full">
      <Categories label={words.sections}>
        {sectionsOf(entries).map(({ name, first }) => <CategoryButton key={first} chosen={!isSearch(search) && name === open.section} onClick={() => keep({ entry: first, search: '' })}>{name}</CategoryButton>)}
      </Categories>
      <div className="flex min-w-0 flex-1 flex-col gap-between p-around">
        <header className="flex shrink-0 items-center gap-4">
          <Back />
          <SearchField label={words.search} value={search} onChange={(value) => keep({ search: value })} />
        </header>
        {shown ? (
          <div className="flex min-h-0 flex-1 gap-4">
            {/* una domanda sola non si sceglie */}
            {(found.length > 1 || isSearch(search)) && <Questions label={words.questions} entries={found} open={shown.id} onOpen={read} />}
            <Answer
              key={shown.id} entry={shown}
              goTo={({ goTo }) => {
                const goal = goTo && placeOf(goTo, checkout)
                return goal ? () => controls.go(goal, sections.buttons.manual) : null
              }}
            />
          </div>
        ) : <Empty>{words.nothing}</Empty>}
      </div>
    </div>
  )
}
