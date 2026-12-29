// Le scelte di «Nuova partita», guardate dalle regole: che cosa ne fanno, e che cosa poi non si cambia più.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { advance, apply, type State } from '../../src/rules'
import { go, newShop } from '../rules/shop'

test('PA-23: con un avatar o con l’altro la partita è la stessa, anche dopo sette ore di gioco: cambia solo l’aspetto del proprietario', () => {
  const days = ([0, 1] as const).map((avatar) => {
    const state = newShop({ avatar }), moments: State[] = [structuredClone(state)]
    for (const [col, row, minutes] of [[5, 5, 120], [20, 24, 300]]) {
      assert.ok(apply(state, go(col, row)).ok)
      advance(state, state.now + minutes * 1_000)
      moments.push(structuredClone(state))
    }
    assert.notDeepEqual(moments[2].people[0].cell, moments[0].people[0].cell)
    assert.ok(moments.every(({ people }) => people[0].kind === 'owner' && people[0].look === avatar))
    // tolto l'aspetto, non resta nessuna differenza
    return moments.map((moment) => ({ ...moment, people: moment.people.map((person) => ({ ...person, look: null })) }))
  })
  assert.deepEqual(days[0], days[1])
})

test('PA-26: dopo «Crea partita» nessun comando porta un simbolo o un avatar nuovi; il nome del negozio e i due colori sì', () => {
  const [, commands] = /export type Command = Readonly<([\s\S]*?)\n>/.exec(readFileSync('src/shared/commands.ts', 'utf8')) ?? []
  const name = "{ do: 'shop.name'; name: string }"
  assert.ok(commands.includes(name))
  // tolto quello, nessun altro porta un nome
  const fields = new Set([...commands.replace(name, '').replaceAll(/\/\/.*/g, '').matchAll(/\b(\w+)\??:/g)].map(([, name]) => name))
  assert.deepEqual(['name', 'shop', 'symbol', 'logo', 'avatar', 'look'].filter((name) => fields.has(name)), [])
  assert.ok(commands.includes("{ do: 'shop.colors'; main: Tint; second: Tint }"))
})
