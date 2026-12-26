'use client'

import { getFurniture } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { ShelfCard } from '@/shared/pages/furniture'
import { cards } from '@/text'
import { useTexts } from '../language'
import { same, sidesOf, spotOf } from './layout'

/** Come si dice ciò che si è scelto: «Burro, terzo ripiano a destra», «Porta destra», «Tutti i ripiani» (SC-60). */
export function useChosenName({ model: id, shelves }: { readonly model: CatalogId; readonly shelves: readonly ShelfCard[] }, chosen: readonly number[]): string {
  const { buttons, words } = useTexts(cards).shelves, model = getFurniture(id), isModule = model.category === 'stockroom'
  if (chosen.length === 1) return words.chosen({ product: shelves[chosen[0] - 1].product, isModule, ...spotOf(model, chosen[0]) })
  if (chosen.length === shelves.length) return isModule ? words.allModules : words.allShelves
  const columns = sidesOf(model).flat(), door = columns.findIndex((column) => same(column, chosen))
  return columns.length > 2 ? words.door({ door: door + 1 }) : door === 0 ? buttons.leftDoor : buttons.rightDoor
}
