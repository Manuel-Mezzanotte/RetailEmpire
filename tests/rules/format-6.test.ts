// Dal formato 5 al 6 (docs/tecnica/salvataggi.md, 3): finiscono i passanti della fase 1 e cominciano i gruppi del quartiere. Chi è già nel lotto
// resta chi era, e finisce la sua visita; i conti dei giorni passati non cambiano; e non si inventa il ricordo di nessuno.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { WARDROBE } from '../../src/catalog'
import { advance, apply, check, fingerprint, pack, unpack, type SavedGame, type State } from '../../src/rules'
import { closeNow, openNow } from '../../src/rules/hours/opening'
import { rows } from '../../src/rules/saves/columns'
import { withGroups } from '../../src/rules/saves/from-5-to-6-groups'
import type { Plain } from '../../src/rules/saves/plain'
import type { PersonState } from '../../src/rules/state'
import { dayOf } from '../../src/rules/time/clock'
import { newShop, pass, sound } from './shop'

const FOLDER = path.resolve(import.meta.dirname, '../saves'), HOUR = 60_000, DAY = 24 * HOUR
/** Lo stato com'è scritto nel file, prima di ogni conversione. */
type Before = Pick<State, 'now' | 'money' | 'history' | 'shop' | 'furniture' | 'tasks' | 'lines' | 'growth' | 'notices' | 'nextId' | 'nextOrder'> & { readonly people: readonly PersonState[]; readonly visits: State['visits'] }
const games = readdirSync(FOLDER).filter((file) => file.endsWith('.format-5.json') && !file.startsWith('catalog')).map((file) => {
  const saved = JSON.parse(readFileSync(path.join(FOLDER, file), 'utf8')) as SavedGame
  return { file, saved, before: rows(saved) as Before }
})
const visitors = ({ people }: Pick<State, 'people'>): readonly PersonState[] => people.filter(({ visit }) => visit !== null)
/** La stessa cosa senza una voce. */
const without = (thing: object, key: string): object => Object.fromEntries(Object.entries(thing).filter(([name]) => name !== key))
const reopened = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))) as SavedGame)

test('salvataggi, 3 e CL-12: chi era nel lotto resta chi era, con lo stesso numero, lo stesso aspetto e la stessa lista, e non diventa un gruppo del quartiere', () => {
  let many = 0
  for (const { file, saved, before } of games) {
    const state = unpack(saved)
    assert.deepEqual(state.people.map(({ visit, ...person }) => [person, visit && { ...visit, list: visit.list.map((article) => without(article, 'matters')) }]),
      before.people.map(({ visit, ...person }) => [person, visit && { ...visit, party: null, swap: null, swaps: [], impulse: null, lacked: [], browse: null, thoughts: [] }]), file)
    for (const { visit } of visitors(state)) assert.ok(visit!.list.every(({ matters }) => matters === 'normal'), file)
    many += visitors(state).length
    // i conti, il registro, le vendite, gli arredi, le file e il livello sono quelli di prima
    for (const [now, then] of [[state.money, before.money], [without(without(without(state.history, 'visits'), 'sales'), 'hours'), before.history], [state.furniture, before.furniture], [state.lines, before.lines], [state.tasks, before.tasks], [without(state.growth, 'families'), without(before.growth, 'families')]]) assert.deepEqual(now, then, file)
    assert.deepEqual([state.groups, state.history.visits, state.history.hours, state.visits.late, state.visits.inside, state.visits.photo], [[], [], [], [], [], before.visits.photo], file)
    // le vendite giorno per giorno si rifanno dagli scontrini: sono i sette giorni prima di oggi, e oggi; che facciano gli incassi del Conto lo guarda `check`
    assert.deepEqual(state.history.sales.days.map(({ day }) => day), state.money.days.slice(-8).map(({ day }) => day), file)
    assert.deepEqual(check(state), [], file)
  }
  assert.ok(many > 30, `${many} clienti nelle partite messe da parte`)
})

test('SV-21: chi ha già l’olio su un ripiano in sala trova aperta la sua famiglia, da oggi e senza un avviso; chi lo ha solo nel retro no', () => {
  const tenthDay = games.find(({ file }) => file.startsWith('tenth-day'))!.before, OIL = 'olive-oil'
  const oilOn = (model: string, label: string | null, product: string | null, families: readonly { node: string; since: number }[] = []): readonly unknown[] => {
    const state = structuredClone(tenthDay)
    Object.assign(state.growth, { families })
    for (const { shelves } of state.furniture) for (const shelf of shelves) if (shelf.label === OIL || shelf.product === OIL) Object.assign(shelf, { label: null, product: null, units: 0 })
    Object.assign(state.furniture.find((one) => one.model === model)!.shelves[0], { label, product, units: product ? 3 : 0 })
    const after = withGroups(state as unknown as Plain) as unknown as State
    assert.deepEqual(after.notices, tenthDay.notices)
    return after.growth.families
  }
  const { now } = tenthDay, opened = { node: 'node-breakfast', since: dayOf(now) }
  // con il cartellino anche se è finito, con le bottiglie anche se il cartellino è già un altro
  assert.deepEqual([oilOn('wall-shelf-large', OIL, null), oilOn('wall-shelf-large', 'rice', OIL), oilOn('storage-rack-small', OIL, OIL)], [[opened], [opened], []])
  assert.deepEqual(oilOn('wall-shelf-large', OIL, OIL, [{ node: 'node-breakfast', since: 2 }]), [{ node: 'node-breakfast', since: 2 }], 'se è già aperta resta com’è')
  // nelle partite messe da parte: tutte quelle che lo avevano in sala, e le altre no
  for (const { file, saved, before } of games) {
    const isOnSale = before.furniture.some(({ model, shelves }) => !model.includes('rack') && shelves.some(({ label, product }) => label === OIL || product === OIL))
    assert.deepEqual(unpack(saved).growth.families.slice(before.growth.families.length).map(({ node }) => node), isOnSale ? ['node-breakfast'] : [], file)
  }
})

test('salvataggi, 3 e CL-02: se il negozio è aperto il prossimo che arriva è un gruppo; chi c’era finisce la visita, e di lui non resta un ricordo', () => {
  for (const { file, saved, before } of games) {
    const state = unpack(saved), old = new Set(visitors(state).map(({ id }) => id)), isOpen = before.shop.state === 'open'
    assert.deepEqual([state.visits.wake, state.nextOrder], isOpen ? [state.now, before.nextOrder + 1] : [null, before.nextOrder], file)
    // chi aspetta alla cassa esce solo se qualcuno lo serve
    const till = state.furniture.find(({ model }) => model === 'checkout-compact')
    if (till && old.size > 0) apply(state, { do: 'owner.work', work: { kind: 'serve', station: till.id } })
    for (const end = state.now + DAY; state.now < end;) {
      advance(state, state.now + HOUR)
      for (const { id, visit } of visitors(state)) assert.equal(visit!.party === null, old.has(id), `${file}: ${id}`)
      assert.deepEqual(check(state), [], file)
    }
    assert.ok(state.history.visits.every(({ id }) => !old.has(id)), file)
    if (isOpen) assert.ok(state.history.visits.length > 0, `${file}: non è venuto nessuno`)
  }
})

test('salvataggi, 3 e PA-94: ogni partita vecchia, aperta, va avanti un giorno e si riapre uguale; e da lì in poi fa le stesse cose', () => {
  for (const { file, saved } of games) {
    const state = unpack(saved)
    advance(state, state.now + DAY)
    const again = reopened(state)
    assert.equal(fingerprint(again), fingerprint(state), file)
    for (const one of [state, again]) advance(one, one.now + DAY / 2)
    assert.equal(fingerprint(again), fingerprint(state), `${file}, mezza giornata dopo`)
  }
})

test('salvataggi, 3 e AS-82: chi c’era tiene il guardaroba con cui è nato, e un gruppo che nasce dopo prende quello di adesso, e lo tiene anche quando torna', () => {
  let returned = 0
  for (const { file, saved, before } of games) {
    const state = unpack(saved), born = new Map(before.people.map(({ id, wardrobe }) => [id, wardrobe]))
    const same = (): void => { for (const { id, wardrobe } of state.people) assert.equal(wardrobe, born.get(id) ?? WARDROBE, `${file}: ${id}`) }
    same()
    // la fase 1 ne aveva uno solo
    assert.deepEqual([...new Set(born.values())], [1], file)
    for (const end = state.now + DAY; state.now < end;) { advance(state, state.now + HOUR); same() }
    assert.ok(state.groups.every(({ wardrobe }) => wardrobe === WARDROBE) && state.history.visits.every(({ wardrobe }) => wardrobe === WARDROBE), file)
    // e se un giorno ce ne sarà uno più nuovo, chi si conosce già torna vestito come prima
    const again = unpack(JSON.parse(JSON.stringify(pack({ ...state, groups: state.groups.map((group) => ({ ...group, wardrobe: 77 })) } as State))) as SavedGame), known = new Set(again.groups.map(({ id }) => id))
    for (const end = again.now + 2 * DAY; again.now < end;) {
      advance(again, again.now + HOUR / 4)
      for (const { id, wardrobe, visit } of again.people) if (visit?.party && !state.people.some((one) => one.id === id)) {
        assert.equal(wardrobe, known.has(visit.group) ? 77 : WARDROBE, `${file}: il gruppo ${visit.group}`)
        if (known.has(visit.group)) returned++
      }
    }
  }
  assert.ok(returned > 5, `è tornato solo ${returned} volte qualcuno che si conosceva`)
})

/** Com'era scritta nel formato 5. */
function asBefore(state: State): SavedGame {
  const old = { ...without(state, 'groups'), visits: without(state.visits, 'openDays'), history: without(without(state.history, 'visits'), 'sales') }
  return JSON.parse(JSON.stringify({ ...pack(old as unknown as State), format: 5 })) as SavedGame
}

test('salvataggi, 3, CL-40 e CL-146: i giorni di apertura sono quelli finiti in cui si sa che è venuto qualcuno', () => {
  const tenth = unpack(games.find(({ file }) => file.startsWith('tenth-day'))!.saved)
  // nove giorni finiti, anche quelli senza nemmeno uno scontrino: qualcuno aveva rinunciato
  assert.equal(tenth.visits.openDays, 9)
  const state = newShop()
  for (const day of [0, 1, 2, 3]) {
    // il primo giorno non apre, il secondo apre e non viene nessuno, dal terzo sì
    Object.assign(state.money.days[day], day === 2 ? { receipts: 3 } : day === 3 ? { closing: 1 } : {})
    advance(state, (day + 1) * DAY)
  }
  assert.equal(state.money.days.length, 5)
  const old = asBefore(state)
  assert.equal(unpack(old).visits.openDays, 2)
  // oggi non è finito: si conterà a mezzanotte
  state.money.days[4].receipts = 5
  assert.equal(unpack(asBefore(state)).visits.openDays, 2)
})

test('salvataggi, 3: a negozio chiuso non cambia nient’altro, e la sveglia dei clienti resta spenta', () => {
  const state = newShop()
  openNow(state)
  pass(state, 5)
  closeNow(state)
  advance(state, state.now + DAY)
  sound(state)
  const again = unpack(asBefore({ ...state, visits: { ...state.visits, late: [], inside: [] } } as State))
  assert.deepEqual([again.visits.wake, again.nextOrder, again.people.length], [null, state.nextOrder, 1])
})
