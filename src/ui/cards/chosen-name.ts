'use client'

import { getFurniture, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { ShelfCard } from '@/shared/pages/furniture'
import { cards, type Language } from '@/text'
import { useLanguage, useTexts } from '../language'
import { isRack, same, sidesOf, spotOf } from './layout'

/** Il posto di un ripiano nel suo arredo: «terzo ripiano a destra». Niente se l'arredo ne ha uno solo. */
export const placeName = (model: CatalogId, shelf: number, language: Language): string => cards[language].shelves.words.place({ isModule: isRack(model), ...spotOf(getFurniture(model), shelf) })

/** Come si dice ciò che si è scelto: «Burro, terzo ripiano a destra», «Porta destra», «Tutti i ripiani» (SC-60), o «Latte fresco, 5 ripiani scelti» (SC-E2). */
export function useChosenName({ model, shelves }: { readonly model: CatalogId; readonly shelves: readonly ShelfCard[] }, chosen: readonly number[]): string {
  const { buttons, words } = useTexts(cards).shelves, isModule = isRack(model), language = useLanguage()
  if (chosen.length === 1) return words.chosen({ product: shelves[chosen[0] - 1].product, isModule, ...spotOf(getFurniture(model), chosen[0]) })
  if (chosen.length === shelves.length) return isModule ? words.allModules : words.allShelves
  const columns = sidesOf(getFurniture(model)).flat(), door = columns.findIndex((column) => same(column, chosen))
  const { label } = shelves[chosen[0] - 1]
  if (door < 0) return [label && nameOf(label)[language], words.several({ shelves: chosen.length })].filter(Boolean).join(', ')
  return columns.length > 2 ? words.door({ door: door + 1 }) : door === 0 ? buttons.leftDoor : buttons.rightDoor
}
