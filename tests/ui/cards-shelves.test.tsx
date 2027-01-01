// I ripiani disegnati, quando un arredo è più largo di quelli della fase 1 (capitolo 8, SC-198). Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { getFurniture } from '@/catalog'
import type { ShelfCard } from '@/shared/pages/furniture'
import { Shelves } from '@/ui/cards/shelves'
import { ShopContext, type ShownShop } from '@/ui/game/shop'

/** Le miniature qui non si disegnano: del negozio guardano solo i colori. */
const SHOP = { company: { main: 27, second: 24 } } as ShownShop
const yogurt = (units: number): ShelfCard => ({ product: 'yogurt', label: 'yogurt', units, holds: 20, missing: false, can: { restock: null, assign: null, free: null, takeBack: null } })
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)

/** Che cosa si vede con quei ripiani scelti: i tasti in cima, quali sono gialli, e i ripiani uno per uno, con quelli scelti. */
function look(id: string, chosen: readonly number[]) {
  const model = getFurniture(id), html = renderToStaticMarkup(<ShopContext value={SHOP}><Shelves model={model} shelves={range(1, model.shelves).map(yogurt)} chosen={chosen} onChoose={() => undefined} /></ShopContext>)
  const [heads, shelves] = [html.slice(0, html.indexOf('<ol')), html.slice(html.indexOf('<ol'))]
  const keys = [...heads.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, about, inside]) => ({ name: inside.replace(/<[^>]*>/g, ''), isOn: about.includes('aria-pressed="true"') }))
  const tiles = [...shelves.matchAll(/<li value="(\d+)"[^>]*>.*?<button([^>]*)>/g)].map(([, number, about]) => ({ number: Number(number), isOn: about.includes('aria-pressed="true"') }))
  return {
    groups: [...heads.matchAll(/role="group" aria-label="([^"]*)"/g)].map(([, name]) => name),
    keys: keys.map(({ name }) => name), on: keys.filter(({ isOn }) => isOn).map(({ name }) => name),
    shelves: tiles.map(({ number }) => number), chosen: tiles.filter(({ isOn }) => isOn).map(({ number }) => number),
  }
}

test('SC-198: con tre porte se ne vede una alla volta, e in cima ci sono «1», «2» e «3»: è accesa quella del ripiano scelto', () => {
  const groups = ['Quali ripiani', 'Porte'], keys = ['Tutto', '1', '2', '3']
  assert.deepEqual(look('fridge-triple-door', [7]), { groups, keys, on: ['2'], shelves: range(6, 10), chosen: [7] })
  assert.deepEqual(look('fridge-triple-door', range(11, 15)), { groups, keys, on: ['3'], shelves: range(11, 15), chosen: range(11, 15) })
  // con «Tutto» si comincia dalla prima; se sono scelti tutti, nessun ripiano è giallo: lo è «Tutto»
  assert.deepEqual(look('fridge-triple-door', range(1, 15)), { groups, keys, on: ['Tutto', '1'], shelves: range(1, 5), chosen: [] })
})

test('SC-198: con due porte si vedono tutte e due, una accanto all’altra', () => {
  const groups = ['Quali ripiani'], keys = ['Tutto', 'Porta sinistra', 'Porta destra'], shelves = range(1, 10)
  assert.deepEqual(look('fridge-double-door', [7]), { groups, keys, on: [], shelves, chosen: [7] })
  assert.deepEqual(look('fridge-double-door', range(1, 5)), { groups, keys, on: ['Porta sinistra'], shelves, chosen: range(1, 5) })
})
