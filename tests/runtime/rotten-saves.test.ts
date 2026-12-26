// Una copia rovinata non deve prendere il posto di una buona, e un file a cui manca qualcosa non si deve aprire (docs/tecnica/
// salvataggi.md, 2 e 3). Qui il processo è come online: senza i controlli a ogni minuto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { State } from '../../src/rules'
import type { ToRules } from '../../src/shared/envelopes'
import { go, nodeRules, openedRules, PAGE, pause } from './node-rules'

const online = { check: null }
const reopen = (text: string): ToRules => ({ kind: 'open', saved: new TextEncoder().encode(text), start: null })
/** Il testo del file di una partita cominciata da un minuto. */
function savedText(): string {
  const { rules, order, say, only, take } = openedRules(online)
  order(pause(false))
  order(go(2, 3))
  rules.run(10, 1)
  take()
  say({ kind: 'save', n: 1, page: PAGE })
  return new TextDecoder().decode(only('saved').bytes)
}

test('salvataggi, 3: un file tagliato in un punto qualsiasi non si apre, e non ferma la pagina', () => {
  const whole = savedText()
  for (let part = 1; part < 60; part++) {
    const { say, only } = nodeRules(online)
    say(reopen(whole.slice(0, Math.floor((whole.length * part) / 60))))
    assert.deepEqual(only('cannotOpen'), { kind: 'cannotOpen', why: 'broken' })
  }
  const { say, only } = nodeRules(online)
  say(reopen(whole))
  assert.equal(only('opened').snapshot.shop.name, 'Da Marta')
})

type Tree = { [key: string]: unknown }
const isTree = (value: unknown): value is Tree => typeof value === 'object' && value !== null && !Array.isArray(value)
/** Ogni voce del file, con ciò che la contiene: `state.money.balance`, `state.furniture.paid`… */
function* entries(tree: Tree, path = ''): Iterable<{ readonly path: string; readonly holder: Tree; readonly key: string }> {
  for (const key of Object.keys(tree)) {
    const value = tree[key]
    yield { path: `${path}${key}`, holder: tree, key }
    if (isTree(value)) yield* entries(value, `${path}${key}.`)
  }
}

test('salvataggi, 3: se nel file manca qualcosa la partita non si apre, e lo slot resta com’era', () => {
  const whole = savedText(), count = [...entries(JSON.parse(whole) as Tree)].length, wrong: string[] = []
  // la versione che l'ha scritto e la vista della pagina possono anche mancare: non sono la partita
  for (let i = 0; i < count; i++) {
    const file = JSON.parse(whole) as Tree, { path, holder, key } = [...entries(file)][i]
    if (path === 'build' || path.startsWith('page')) continue
    delete holder[key]
    const { say, take } = nodeRules(online)
    say(reopen(JSON.stringify(file)))
    const { kind } = take()[0]
    if (kind !== 'cannotOpen') wrong.push(`${path} → ${kind}`)
  }
  assert.deepEqual(wrong, [], `${wrong.length} voci su ${count}`)
})

const SPOILED: Readonly<Record<string, (state: State) => void>> = {
  'NaN nel saldo': ({ money }) => { money.balance = Number.NaN },
  'mezzo centesimo nel saldo': ({ money }) => { money.balance += 0.5 },
  'NaN negli XP': ({ growth }) => { growth.xp = Number.NaN },
  'undefined al posto di quanto si è pagato un arredo': ({ furniture }) => { Object.assign(furniture[0], { paid: undefined }) },
}
test('salvataggi, 2: una partita con un numero che il file non sa scrivere non si salva: resta la copia di prima', () => {
  const wrong: string[] = []
  for (const [what, spoil] of Object.entries(SPOILED)) {
    const { state, say, take } = openedRules(online)
    spoil(state)
    say({ kind: 'save', n: 1, page: PAGE })
    // le regole si fermano: da qui in poi non si salva più niente, e si riparte dalla copia buona (TECNICA, 8)
    const sent = take().map((message) => (message.kind === 'stopped' ? message.code : message.kind)).join()
    if (sent !== 'save') wrong.push(`${what} → ${sent}`)
  }
  assert.deepEqual(wrong, [])
})

test('salvataggi, 2: se nel file la vista manca o è rovinata, la partita si apre lo stesso e si guarda dal posto di partenza (AS-59)', () => {
  const file = JSON.parse(savedText()) as { page: { camera: Tree } }
  const pageOf = (page: unknown): unknown => { const { say, only } = nodeRules(online); say(reopen(JSON.stringify({ ...file, page }))); return only('opened').page }
  assert.deepEqual(pageOf(file.page), PAGE)
  const lacking = { ...file.page.camera }
  delete lacking.turn
  for (const wrong of [undefined, null, 5, {}, { camera: null }, { camera: lacking }, { camera: { ...file.page.camera, x: null } }]) assert.equal(pageOf(wrong), null, JSON.stringify(wrong))
})
