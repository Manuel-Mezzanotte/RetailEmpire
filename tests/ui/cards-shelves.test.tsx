// I ripiani disegnati, quando un arredo è più largo di quelli della fase 1 (capitolo 8, SC-198). Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { getFurniture } from '@/catalog'
import type { ShelfCard } from '@/shared/pages/furniture'
import { Shelves } from '@/ui/cards/shelves'

const yogurt = (units: number): ShelfCard => ({ product: 'yogurt', label: 'yogurt', units, holds: 20, missing: false, can: { restock: null, assign: null, free: null, takeBack: null } })
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)

/** Che cosa si vede con quei ripiani scelti: le porte in cima, e i ripiani uno per uno. */
function look(id: string, chosen: readonly number[]) {
  const model = getFurniture(id), html = renderToStaticMarkup(<Shelves model={model} shelves={range(1, model.shelves).map(yogurt)} chosen={chosen} onChoose={() => undefined} />)
  const heads = [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].filter(([, , text]) => text !== 'Yogurt')
  return {
    shelves: [...html.matchAll(/<li value="(\d+)"/g)].map(([, number]) => Number(number)),
    heads: heads.map(([, , text]) => text),
    shown: heads.filter(([, about]) => about.includes('aria-current="true"')).map(([, , text]) => text),
    pressed: heads.filter(([, about]) => about.includes('aria-pressed="true"')).map(([, , text]) => text),
  }
}

test('SC-198: con tre porte se ne vede una alla volta, e in cima ci sono «1», «2» e «3»: è segnata quella del ripiano scelto', () => {
  const heads = ['Tutto', '1', '2', '3']
  assert.deepEqual(look('fridge-triple-door', [7]), { shelves: range(6, 10), heads, shown: ['2'], pressed: [] })
  assert.deepEqual(look('fridge-triple-door', range(11, 15)), { shelves: range(11, 15), heads, shown: ['3'], pressed: ['3'] })
  // con «Tutto» si comincia dalla prima
  assert.deepEqual(look('fridge-triple-door', range(1, 15)), { shelves: range(1, 5), heads, shown: ['1'], pressed: ['Tutto'] })
})

test('SC-198: con due porte si vedono tutte e due, una accanto all’altra', () => {
  assert.deepEqual(look('fridge-double-door', [7]), { shelves: range(1, 10), heads: ['Tutto', 'Porta sinistra', 'Porta destra'], shown: [], pressed: [] })
})
