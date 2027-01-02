// File scritti bene che raccontano una partita impossibile: pezzi di due copie, posti e numeri che non possono esistere, tabelle senza fine.
// Uno solo rovinato per strada non arriva fin qui: la compressione si accorge di un bit cambiato. Questi li può scrivere solo un nostro difetto,
// o chi ci mette le mani. Non si devono aprire (PA-119), e soprattutto non devono piantare la pagina.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DAY, WALK_CELL } from '../../src/catalog'
import { advance, FORMAT, pack, type SavedGame, type State } from '../../src/rules'
import { columns } from '../../src/rules/saves/columns'
import { setWake } from '../../src/rules/time/wakes'
import { stopWalking } from '../../src/rules/walk/walk'
import { BusyShop } from '../rules/busy'
import { newShop } from '../rules/shop'
import { go, nodeRules, PAGE, pause } from './node-rules'

/** Una voce qualsiasi, da rovinare senza chiedere permesso ai tipi. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- qui si scrivono apposta cose che i tipi non lasciano scrivere
type Loose = any
const fileOf = (state: State): Loose => JSON.parse(JSON.stringify(pack(state)))

/**
 * Una partita piena, con almeno una sagoma in viaggio e un ripiano con della merce, in due momenti diversi. Fra l'uno e l'altro cambiano
 * anche i pezzi negli arredi: a dire che un file è fatto di due copie sono i totali, e con gli stessi pezzi tornerebbero.
 */
const [early, late, full] = ((): [Loose, Loose, State] => {
  const busy = new BusyShop(newShop(), 7), { state } = busy, steps = (many: number): void => { for (let i = 0; i < many; i++) busy.step() }
  const inFurniture = (): number => state.furniture.flatMap(({ shelves }) => shelves).reduce((sum, { units }) => sum + units, 0)
  steps(1_500)
  const before = fileOf(state), then = inFurniture()
  steps(300)
  while (!state.furniture.some((piece) => piece.state === 'ghost') || inFurniture() === 0 || inFurniture() === then) busy.step()
  // questi clienti li muove la prova, senza una visita: arrivati dove andavano resterebbero fermi per sempre. Qui stanno uscendo, e ripartono domani
  const customers = state.people.filter(({ kind }) => kind === 'customer')
  for (const customer of customers) stopWalking(state, customer)
  advance(state, state.now + WALK_CELL)
  for (const [group, customer] of customers.entries()) {
    Object.assign(customer, { visit: { group, day: 1, party: null, list: [], taken: [], aim: null, swap: null, swaps: [], impulse: null, lacked: [], browse: null, moment: null, thoughts: [], leaving: true } })
    setWake(state, 'person', customer, state.now + DAY)
  }
  return [before, fileOf(state), state]
})()

/** Che cosa risponde il processo a quel file. Se la partita si apre, va avanti un'ora con il proprietario che cammina, e poi si salva. */
function answerTo(file: Loose): string {
  const { say, take, rules } = nodeRules({ check: null })
  const answer = (): string => { const last = take().at(-1); return last?.kind === 'cannotOpen' ? `cannotOpen ${last.why}` : last?.kind === 'stopped' ? `stopped: ${last.message}` : last?.kind ?? 'niente' }
  say({ kind: 'open', saved: new TextEncoder().encode(typeof file === 'string' ? file : JSON.stringify(file)), start: null })
  const first = answer()
  if (first !== 'opened') return first
  say({ kind: 'command', n: 1, command: pause(false) })
  say({ kind: 'command', n: 2, command: go(3, 4) })
  for (let minute = 0; minute < 60; minute++) rules.run(10, 1)
  say({ kind: 'save', n: 1, page: PAGE })
  const end = answer()
  return end === 'saved' ? 'opened' : `opened, poi ${end}`
}
/** Lo stesso file con un'altra partita dentro. I totali sono i suoi: così a fermarlo devono essere le sue voci. */
function spoiled(spoil: (state: Loose) => void): Loose {
  const state = structuredClone(full) as Loose
  spoil(state)
  const { balance, xp } = { ...state.money, ...state.growth }
  return { ...late, totals: { ...pack(full).totals, balance, xp, nextId: state.nextId, ...unitsOf(state) }, ...columns(state) }
}
/** I pezzi, contati a mano: chi apre li riconta. */
function unitsOf({ deliveries, dock, furniture, people }: Loose): { units: number } {
  const stacks = [...deliveries, ...people].flatMap(({ goods }: Loose) => goods).concat(dock.filter(Boolean), furniture.flatMap(({ shelves }: Loose) => shelves.filter(({ product }: Loose) => product)))
  return { units: stacks.reduce((sum: number, { units }: Loose) => sum + units, 0) }
}

test('la partita di queste prove si apre, va avanti e si salva: a fermare le altre è solo ciò che si rovina', () => {
  assert.equal(answerTo(late), 'opened')
  assert.equal(answerTo(spoiled(() => {})), 'opened')
  assert.notDeepEqual(early.totals, late.totals)
})

test('PA-119: un file con dentro pezzi di due copie diverse non si apre', () => {
  const other = new BusyShop(newShop(), 99)
  for (let i = 0; i < 2_000; i++) other.step()
  const strange = fileOf(other.state)
  for (const [what, file] of Object.entries<Loose>({
    'i totali della copia di prima': { ...late, totals: early.totals },
    'i nomi della copia di prima': { ...late, names: early.names },
    'gli arredi della copia di prima': { ...late, state: { ...late.state, furniture: early.state.furniture } },
    'le persone della copia di prima': { ...late, state: { ...late.state, people: early.state.people } },
    'i nomi di un’altra partita': { ...late, names: strange.names },
    'lo stato di un’altra partita, con il codice di questa': { ...late, state: { ...strange.state, game: late.state.game } },
    'due file uno in fila all’altro': JSON.stringify(late) + JSON.stringify(late),
  })) assert.equal(answerTo(file), 'cannotOpen broken', what)
})

test('PA-119: un file con dentro tutt’altro, o con chiavi che per JavaScript vogliono dire altro, non si apre', () => {
  const text = JSON.stringify(late), balance = Number(late.totals.balance)
  const poor = structuredClone(late)
  delete poor.state.money.balance
  for (const [what, file] of Object.entries<Loose>({
    niente: '', 'un elenco': '[]', 'un numero': '5', 'il nulla': 'null', 'una busta': { kind: 'saved', bytes: text },
    'il formato in lettere': { ...late, format: '1' }, 'un formato e mezzo': { ...late, format: 1.5 }, 'un formato sotto zero': { ...late, format: -1 },
    'i nomi che sono numeri': { ...late, names: late.names.map((_name: string, at: number) => at) }, 'un nome che non c’è': text.replace('"product*":[', '"product*":[-1,').replace(/("n":)(\d+)/, '$1$2'),
    'una colonna di troppo per finta': text.replace('"state":{', '"state":{"__proto__":{"x":1},'),
    'il saldo solo nel prototipo': JSON.stringify(poor).replace('"money":{', `"money":{"__proto__":{"balance":${balance}},`),
    'il saldo scritto due volte': text.replace(`"balance":${balance},"days"`, `"balance":${balance},"balance":${balance + 5},"days"`),
    'centomila elenchi uno dentro l’altro': text.replace('"state":{', `"state":{"deep":${'['.repeat(100_000)}${']'.repeat(100_000)},`),
  })) assert.equal(answerTo(file), 'cannotOpen broken', what)
  assert.equal(answerTo({ ...late, format: FORMAT + 1 }), 'cannotOpen newer')
})

test('PA-119: una partita che le regole non sanno aprire dice che non si apre, non che il gioco si è fermato', () => {
  const wrong: string[] = []
  for (const [what, spoil] of Object.entries<(state: Loose) => void>({
    'due arredi con lo stesso id': ({ furniture }) => { furniture[60].id = furniture[61].id },
    'due persone con lo stesso id': ({ people }) => { people[1].id = people[0].id },
    'nessun proprietario': ({ people }) => { people.splice(people.findIndex(({ kind }: Loose) => kind === 'owner'), 1) },
    'il proprietario fuori dalla griglia': ({ people }) => { Object.assign(people.find(({ kind }: Loose) => kind === 'owner'), { cell: 99_999_999, from: null, goal: null, wake: null }) },
    'un terreno che non c’è': ({ plan }) => { plan.lots.push(99) },
    'una stanza senza caselle': ({ plan }) => { plan.rooms[0].cells = [] },
    'una stanza più grande della griglia': ({ plan }) => { plan.rooms[0].cells[1] = 1_000_000 },
    'una stanza che comincia prima della griglia': ({ plan }) => { plan.rooms[0].cells[0] = -3 },
    'nessun muro': ({ plan }) => { plan.pieces = [] },
  })) { const answer = answerTo(spoiled(spoil)); if (answer !== 'cannotOpen broken') wrong.push(`${what} → ${answer}`) }
  assert.deepEqual(wrong, [])
})

test('PA-119: una partita con qualcosa che non arriverà mai, o che sta dove non c’è niente, non si apre, come quella senza mezzanotte', () => {
  const wrong: string[] = []
  for (const [what, spoil] of Object.entries<(state: Loose) => void>({
    'una sagoma che non aspetta niente': ({ furniture }) => { furniture.find(({ state }: Loose) => state === 'ghost').wake = null },
    'un cliente fermo per sempre': ({ people }) => { people.find(({ kind }: Loose) => kind === 'customer').wake = null },
    'un arredo fuori dalla griglia': ({ furniture }) => { furniture.at(-1).place.col = 5_000 },
    'un arredo in un piano che non c’è': ({ furniture }) => { furniture.at(-1).place.floor = 3 },
    'il contatore degli id più basso di quelli dati': (state) => { state.nextId = 60 },
  })) { const answer = answerTo(spoiled(spoil)); if (answer !== 'cannotOpen broken') wrong.push(`${what} → ${answer}`) }
  assert.deepEqual(wrong, [])
})

test('salvataggi, 2: un −0 nel file non apre una partita che poi non si può più salvare', () => {
  // è l'ultima voce di `growth`; `JSON.stringify` scriverebbe 0, e quindi si cambia il testo
  const text = JSON.stringify({ ...late, totals: { ...late.totals, xp: 0 } }).replace(/"xp":\d+}/, '"xp":-0}'), { state } = JSON.parse(text) as Loose
  assert.ok(Object.is(state.growth.xp, -0))
  assert.equal(answerTo(text), 'cannotOpen broken')
})

test('salvataggi, 2: una tabella che dice di avere miliardi di righe non si costruisce, prima di averle contate', (context) => {
  // non si aspetta che la memoria finisca davvero: si guarda quante righe chiede
  const make = Array.from.bind(Array) as (...given: unknown[]) => unknown[]
  let most = 0
  context.mock.method(Array, 'from', (...given: unknown[]) => {
    const { length } = given[0] as { length?: number }
    most = Math.max(most, length ?? 0)
    if (most > 1_000_000) throw new RangeError('troppe righe')
    return make(...given)
  })
  const file = structuredClone(late)
  file.state.money.rows.n = 4_000_000_000
  assert.equal(answerTo(file), 'cannotOpen broken')
  assert.ok(most < 1_000_000, `righe chieste: ${most}`)
})

test('PA-119: con un’ora che non può esistere la partita non si apre', () => {
  // qui il tempo non si fa scorrere: non finirebbe
  const opens = (now: number): string => {
    const { say, take } = nodeRules({ check: null })
    say({ kind: 'open', saved: new TextEncoder().encode(JSON.stringify(spoiled((state) => { state.now = now }) as SavedGame)), start: null })
    return take()[0].kind
  }
  // prima delle 07:00 del giorno 1 non c'è ancora nessuna partita (PA-28); fra trecento milioni di anni nemmeno
  assert.deepEqual([-1, 0, 2 ** 52].map(opens), ['cannotOpen', 'cannotOpen', 'cannotOpen'])
})

test('PA-119: cambiando una lettera qualsiasi la partita non si apre, oppure si apre e va avanti: non si ferma mai', () => {
  const text = JSON.stringify(late), wrong: string[] = []
  // sempre le stesse: una lettera ogni 71, e al suo posto un numero diverso ogni volta
  for (let at = 5; at < text.length; at += 71) {
    const fresh = '0123456789-'[(at * 7) % 11]
    const answer = answerTo(text.slice(0, at) + fresh + text.slice(at + 1))
    if (!/^(opened|cannotOpen (broken|newer))$/.test(answer)) wrong.push(`${text.slice(at - 12, at)}[${text[at]}→${fresh}] → ${answer}`)
  }
  assert.deepEqual(wrong, [])
})
