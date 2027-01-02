// Le pagine vere nel loro processo: partono quando c'è qualcosa di nuovo da leggere, non quattro volte al secondo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lot, type CatalogId } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { PageBase, PageRequest } from '../../src/shared/pages'
import type { BarPage } from '../../src/shared/pages/bar'
import type { BuildPage } from '../../src/shared/pages/build'
import type { ThingPage } from '../../src/shared/pages/furniture'
import { openedRules, pause, SEVEN } from './node-rules'

const buy = (model: CatalogId, col: number, row: number, cost: number): Command => ({ do: 'furniture.buy', model, place: { ...lot(col, row), facing: 2 }, cost })

/** Un processo con le pagine aperte: dopo ogni cosa si guarda quali sono arrivate. */
function opened() {
  const node = openedRules()
  const arrived = (): (readonly [key: string, page: PageBase | null])[] => node.take().flatMap((message) => (message.kind === 'page' ? [[message.key, message.page] as const] : []))
  const watch = (key: string, page: PageRequest): PageBase | null => {
    node.say({ kind: 'watch', key, page })
    const [[from, answer], ...others] = arrived()
    assert.deepEqual([from, others], [key, []])
    return answer
  }
  const order = (command: Command) => { node.say({ kind: 'command', n: 1, command }); return arrived() }
  /** Fa passare tanti decimi di minuto; dà le pagine arrivate, una per una. */
  const run = (tenths: number) => { for (let i = 0; i < tenths; i++) node.rules.run(1, 1); return arrived() }
  return { ...node, watch, order, run }
}

test('la barra arriva una volta al minuto di gioco, e l’elenco di «Costruisci» solo quando cambia qualcosa (SC-29)', () => {
  const { watch, order, run } = opened()
  assert.equal((watch('bar', { page: 'bar' }) as BarPage).minute, SEVEN)
  assert.equal((watch('build', { page: 'build' }) as BuildPage).items.length, 26)
  // togliere la pausa cambia la barra, e basta
  assert.deepEqual(order(pause(false)).map(([key]) => key), ['bar'])
  // appena il tempo parte la partita non è più nuova (SC-30)
  assert.deepEqual(run(3).map(([key, page]) => [key, (page as BarPage).isNew]), [['bar', undefined]])
  const pages = run(100)
  assert.deepEqual(pages.map(([key]) => key), Array.from({ length: 10 }, () => 'bar'), 'dieci minuti e un pezzetto, dieci volte')
  assert.deepEqual(pages.map(([, page]) => (page as BarPage).minute - SEVEN), Array.from({ length: 10 }, (_, i) => (i + 1) * 1_000))
  // e quando cambia, arriva al più un terzo di secondo dopo
  for (const [, page] of pages) assert.ok(page!.at - (page as BarPage).minute <= 300, String(page!.at))
})

test('comprando, le pagine arrivano subito, anche in pausa: l’elenco solo se qualcosa non si può più comprare', () => {
  const { watch, order, state } = opened()
  // con 2.150 € l'arredo più caro, una fila di carrelli da 2.000 €, si compra ancora dopo il primo scaffale e non dopo il secondo
  state.money.balance = 215_000
  watch('bar', { page: 'bar' })
  watch('build', { page: 'build' })
  const [[key, bar], ...others] = order(buy('wall-shelf-small', 2, 2, 15_000))
  assert.deepEqual([key, (bar as BarPage).balance, others], ['bar', 200_000, []], 'con 2.000 € si compra ancora tutto')
  const [, [second, build]] = order(buy('wall-shelf-small', 3, 2, 15_000))
  assert.equal(second, 'build')
  const { items } = build as BuildPage
  assert.deepEqual(items.filter(({ can }) => can.buy !== null).map(({ model, can }) => [model, can.buy]), ['cart-row', 'cart-row-large'].map((model) => [model, { code: 'money.short', missing: 15_000 }]))
  assert.deepEqual(order(buy('wall-shelf-small', 2, 2, 15_000)), [], 'un acquisto rifiutato non cambia niente')
})

test('la scheda di una sagoma arriva una volta al minuto, e da sola diventa quella del pacco, che non cambia più (CO-57)', () => {
  const { watch, order, run, state } = opened()
  order(buy('wall-shelf-small', 2, 2, 15_000))
  const { id } = state.furniture.at(-1)!, says = (page: PageBase | null) => (page as ThingPage).says
  assert.deepEqual(says(watch('card', { page: 'furniture', of: id })), { code: 'parcel.onTheWay', left: 60_000 })
  order(pause(false))
  const pages = run(600)
  assert.equal(pages.length, 60)
  assert.deepEqual(pages.slice(0, 3).map(([, page]) => says(page)), [59_000, 58_000, 57_000].map((left) => ({ code: 'parcel.onTheWay', left })))
  assert.deepEqual([pages.at(-1)![1]!.page, says(pages.at(-1)![1])], ['parcel', { code: 'parcel.toBuild', left: 15_000 }])
  assert.deepEqual(run(100), [])
  // venduto da un'altra parte, la scheda resta vuota: chi la guarda la chiude (SC-37)
  assert.deepEqual(order({ do: 'furniture.sell', furniture: id, value: 4_500 }), [['card', null]])
})
