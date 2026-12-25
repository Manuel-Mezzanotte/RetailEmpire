'use client'

import { cn } from 'cn'
import { useEffect } from 'react'
import { getFurniture, nameOf } from '@/catalog'
import type { Id } from '@/shared/basics'
import type { FurniturePage, ShelfCard, ThingPage } from '@/shared/pages/furniture'
import { cards, format, furnitureName, parts, sayCard } from '@/text'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Button } from '../parts/button'
import { Card } from '../parts/card'

/** La scheda di un arredo: finché è in viaggio la sagoma, poi il pacco da montare, poi l'arredo pronto (SC-59). Cambia da sola. */
export function ThingCard({ of, shelf }: { readonly of: Id; readonly shelf: number | null }) {
  const shop = useShop(), { controls } = shop, language = useLanguage(), page = usePage<ThingPage>(shop, { page: 'furniture', of })
  const { words } = useTexts(cards).thing
  // la cosa non c'è più: la sua scheda si chiude (SC-37)
  useEffect(() => { if (page === null) controls.close() }, [page, controls])
  if (!page) return null
  return (
    <Card name={furnitureName(page, language)} onFind={() => controls.flyTo({ furniture: of })} onClose={() => controls.close()}>
      <div className="flex flex-col gap-3">
        {/* prima di tutto che cosa succede (SC-56), poi che cosa c'è dentro, in fondo i numeri (SC-54) */}
        <p className="font-semibold">{sayCard(page.says, language)}</p>
        {page.page === 'furniture' && page.shelves.length > 0 && <Shelves page={page} chosen={shelf} />}
        <p className="text-sm text-muted-foreground">{words.paid({ paid: page.paid })}</p>
      </div>
    </Card>
  )
}

/** Al posto di una scheda che si è rotta (SC-193): si chiude come le altre, e si può riprovare. */
export function BrokenCard({ of, onRetry }: { readonly of: Id; readonly onRetry: () => void }) {
  const { controls } = useShop(), { words, buttons } = useTexts(parts)
  return (
    <Card name={words.pageBroken} onFind={() => controls.flyTo({ furniture: of })} onClose={() => controls.close()}>
      <Button onClick={onRetry}>{buttons.retry}</Button>
    </Card>
  )
}

/** I ripiani uno sotto l'altro, dal primo; in magazzino si chiamano moduli. */
function Shelves({ page: { model, shelves }, chosen }: { readonly page: FurniturePage; readonly chosen: number | null }) {
  const { words } = useTexts(cards).thing, name = getFurniture(model).category === 'stockroom' ? words.module : words.shelf
  return (
    <ol className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {shelves.map((card, index) => <Shelf key={index} card={card} name={name({ shelf: index + 1 })} chosen={chosen === index + 1} />)}
    </ol>
  )
}

function Shelf({ card: { product, units, holds, missing }, name, chosen }: { readonly card: ShelfCard; readonly name: string; readonly chosen: boolean }) {
  const { words } = useTexts(cards).thing, language = useLanguage()
  return (
    <li aria-current={chosen || undefined} title={name} className={cn('flex min-h-9 items-center gap-3 px-3 py-1.5', chosen && 'bg-accent')}>
      <span className={cn('min-w-0 flex-1', !product && 'text-muted-foreground')}>{product ? nameOf(product)[language] : words.noProduct}</span>
      {product && <span className="font-semibold tabular-nums">{format[language].filled(units, holds)}</span>}
      {missing && <span role="img" title={words.finished} aria-label={words.finished} className="grid size-5 shrink-0 place-items-center rounded-full bg-urgent text-sm font-semibold text-white">!</span>}
    </li>
  )
}
