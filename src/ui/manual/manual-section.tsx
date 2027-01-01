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
import { Tabs } from '../parts/tabs'
import { isSearch } from '../tablet/search'
import { Answer } from './answer'
import { listed, sectionsOf } from './find'
import { iconOf } from './pictures'
import { FoundQuestions, NearQuestions } from './questions'
import { entryOfFurniture, mostInNeed, placeOf } from './where'

/** Il manuale (SC-157): a sinistra gli argomenti, o ciò che si è trovato, in alto la ricerca, e una voce per volta. */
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
  const searching = isSearch(search), topics = sectionsOf(entries)
  return (
    <div className="grid h-full grid-cols-[262px_minmax(0,1fr)] gap-4.5 low:grid-cols-[222px_minmax(0,1fr)] low:gap-3">
      {searching && found.length > 0 ? <FoundQuestions label={words.questions} entries={found} open={shown?.id ?? ''} onOpen={read} /> : (
        <Tabs
          label={words.sections} size="list" chosen={searching ? null : topics.find(({ name }) => name === open.section)?.first ?? null}
          all={topics.map(({ name, first }) => ({ id: first, name, icon: iconOf(first) }))} onChoose={(first) => keep({ entry: first, search: '' })}
        />
      )}
      <div className="relative flex min-h-0 flex-col gap-3.5 low:gap-2.5">
        {shown ? (
          <>
            <Answer
              key={shown.id} entry={shown}
              goTo={({ goTo }) => {
                const goal = goTo && placeOf(goTo, checkout)
                return goal ? () => controls.go(goal, sections.buttons.manual) : null
              }}
            />
            {!searching && found.length > 1 && <NearQuestions label={words.questions} entries={found} open={shown.id} onOpen={read} />}
          </>
        ) : <><Back className="self-start" /><Empty>{words.nothing}</Empty></>}
        <div className="absolute top-0 right-0 narrow:[&>label]:w-48"><SearchField label={words.search} value={search} onChange={(value) => keep({ search: value })} /></div>
      </div>
    </div>
  )
}
