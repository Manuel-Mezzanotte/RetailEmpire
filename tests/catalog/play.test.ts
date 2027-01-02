// La partita nel terminale: gli stessi comandi del tablet, le risposte a parole, e il caso da rifare (docs/TECNICA.md, 8 e 11).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readCase, replayCase } from '../../scripts/rules/play/case'
import { frozenGames } from '../../scripts/rules/play/frozen'
import { fakeGame, realGame, type Played } from '../../scripts/rules/play/game'
import { Session } from '../../scripts/rules/play/session'
import { NotClear, readCommand } from '../../scripts/rules/play/words'
import { openReady } from '../../src/ready'
import { advance, createGame, FORMAT, pack, unpack, type SavedGame } from '../../src/rules'
import type { NewGame } from '../../src/shared/envelopes'
import type { GameCase } from '../../src/shared/game-case'

/** Una partita, e ciò che si legge dopo ogni riga. */
function terminal(game = realGame(openReady('first-day'))): { readonly session: Session; says(line: string): string; readonly first: string } {
  let read: string[] = []
  const session = new Session(game, (text) => read.push(text)), first = read.join('\n')
  return { session, first, says(line) { read = []; assert.equal(session.line(line), true); return read.join('\n') } }
}

test('le righe del terminale diventano i comandi dei formati', () => {
  const commands = {
    'time.pause on=no': { do: 'time.pause', on: false },
    'shop.name name=Da_Marta': { do: 'shop.name', name: 'Da Marta' },
    'furniture.buy model=017 place=5,2,sud cost=1250': { do: 'furniture.buy', model: 'fridge-double-door', place: { col: 53, row: 68, floor: 0, facing: 2 }, cost: 125_000 },
    'furniture.move furniture=#12 place=5,2,ovest,1': { do: 'furniture.move', furniture: 12, place: { col: 53, row: 68, floor: 1, facing: 3 } },
    'wall.put piece=window at=3,1,ovest cost=60 value=0,50': { do: 'wall.put', piece: 'structure-window', at: { col: 51, row: 67, floor: 0, side: 'west' }, cost: 6_000, value: 50 },
    'goods.order lines=spaghetti:2,paper-bags:1 cost=47,50': { do: 'goods.order', lines: [{ product: 'spaghetti', crates: 2 }, { product: 'paper-bags', crates: 1 }], cost: 4_750 },
    'shelf.assign furniture=3 shelves=1,2 product=niente': { do: 'shelf.assign', furniture: 3, shelves: [1, 2], product: null },
    'shelf.assign furniture=3 shelves=1 product=paper-bags': { do: 'shelf.assign', furniture: 3, shelves: [1], product: 'paper-bags' },
    'price.set product=spaghetti price=1,5': { do: 'price.set', product: 'spaghetti', price: 150 },
    'stock.limits product=spaghetti min=20 max=80': { do: 'stock.limits', product: 'spaghetti', min: 20, max: 80 },
    'owner.go to=12,11': { do: 'owner.go', to: { col: 60, row: 77, floor: 0 } },
    'owner.work restock furniture=3 shelves=1': { do: 'owner.work', work: { kind: 'restock', furniture: 3, shelves: [1] } },
    'owner.work store': { do: 'owner.work', work: { kind: 'store' } },
    'paint spots=[{"floor":{"col":60,"row":77,"floor":0}}] tint=12': { do: 'paint', spots: [{ floor: { col: 60, row: 77, floor: 0 } }], tint: 12 },
  }
  for (const [line, command] of Object.entries(commands)) assert.deepEqual(readCommand(line), command, line)
})

test('una riga che non si capisce dice come si scrive, e la partita non cambia', () => {
  for (const [line, why] of [
    ['compra', /«compra» non c’è/], ['owner.go', /manca to\. Si scrive così: owner\.go to=12,11/], ['owner.go to=12', /«12» non va bene/], ['owner.go to=12,11 now=yes', /non ha «now»/],
    ['owner.go 12,11', /si scrive nome=valore/], ['furniture.buy model=055 place=1,1,nord cost=1', /«055» non va bene/], ['owner.work dance', /«dance» non è un lavoro/], ['toString', /non c’è/], ['goods.order lines=pane:1 cost=1', /«pane:1» non va bene/],
  ] as const) assert.throws(() => readCommand(line), (error) => error instanceof NotClear && why.test(error.message), line)
  const { says, session } = terminal(), before = session.now
  assert.match(says('fino mezzogiorno'), /si scrive così: fino 08:00/)
  assert.match(says('+dieci'), /si scrive così: \+10/)
  assert.equal(session.now, before)
})

test('con le regole vere: il primo giorno si apre vuoto, si cammina e passa il tempo', () => {
  const { first, says } = terminal()
  assert.match(first, /^Bottega di prova · chiuso · giorno 1, lunedì, 07:00 · 1\.500\u00a0€\nClienti: 0\nProprietario: \(7, 8\), fermo\nArredi: nessuno\n/)
  assert.equal(says('owner.go to=7,5'), 'fatto')
  assert.equal(says('+2'), 'giorno 1, lunedì, 07:02')
  assert.match(says('stato'), /Proprietario: \(7, 5\), fermo/)
  assert.equal(says('fino 08:00'), 'giorno 1, lunedì, 08:00')
  assert.equal(says('fino 06:30'), 'giorno 2, martedì, 06:30')
  assert.match(says('pagina non-esiste'), /«non-esiste» non c'è/)
  assert.match(says('aiuto'), /furniture\.buy model=001 place=12,11,nord cost=1,40/)
})

test('un difetto delle regole ferma la partita: un errore, o un conto che non torna', () => {
  const game = realGame(openReady('first-day'))
  assert.throws(() => terminal({ ...game, apply: () => { throw new Error('la regola rotta') } }).says('owner.stop'), /la regola rotta/)
  assert.throws(() => terminal({ ...game, wrong: () => ['AR-01: mancano 3 pezzi'] }).says('+3'), /07:03: un conto non torna\. AR-01: mancano 3 pezzi/)
})

test('con le regole finte il negozio va da solo, e si legge che cosa succede', () => {
  const { says } = terminal(fakeGame()), half = says('+30')
  for (const wanted of [/10:\d\d {2}entra il cliente \d+/, /Frigorifero a due porte 1 \(#9\), ripiano \d+: \d+ × /, /il cliente \d+ ha in mano \d+ × /, /Cassa 1 \(#1\): \+\d+,\d\d\u00a0€/, /allo scarico: \d+ × /]) assert.match(half, wanted)
  assert.match(says('furniture.buy model=001 place=5,5,sud cost=150'), /^fatto: #\d+\n.*il saldo è .*\n.*Scaffale a parete piccolo 14 \(#\d+\) in \(5, 5\): in viaggio/)
  assert.match(says('+120'), /\n… e altre \d+ cose\ngiorno 3, mercoledì, 12:30$/)
  assert.match(says('owner.go to=5,2'), /^no: Da qui non si arriva\.$/)
})

const START: NewGame = { shop: 'Bottega', symbol: 1, main: 24, second: 25, avatar: 1, difficulty: 'normal', seed: 7, game: 'caso' }
const walk = { at: 420_000, command: { do: 'owner.go', to: { col: 59, row: 74, floor: 0 } } } as const
const replayed = (found: GameCase): string => { const read: string[] = []; replayCase(readCase(JSON.stringify(found)), (text) => read.push(text)); return read.join('\n') }

test('TECNICA 8: un caso si rifà dalle sue mosse, da una partita nuova o dall’ultima copia', () => {
  const fresh = replayed({ saved: null, start: START, moves: [walk], now: 425_000, message: 'prova' })
  assert.match(fresh, /Si era fermato così: prova\n[^]*> \{"do":"owner\.go"[^]*\nfatto\n[^]*Nessun errore fino a giorno 1, lunedì, 07:06/)
  const state = openReady('first-day')
  advance(state, 480_000)
  assert.match(replayed({ saved: JSON.stringify(pack(state)), start: null, moves: [], now: 490_000, message: 'prova' }), /giorno 1, lunedì, 08:00[^]*Nessun errore fino a giorno 1, lunedì, 08:11/)
})

test('TECNICA 8: un caso con un salto a metà si rifà fino in fondo, e le mosse dopo restano ai loro istanti', () => {
  const night = { at: 420_000, command: { do: 'time.skip', before: 30 } } as const, found = { saved: null, start: START, now: 460_000, message: 'prova' }
  assert.match(replayed({ ...found, moves: [night, { ...walk, at: 450_000 }] }), /"time\.skip"[^]*\nfatto\n[^]*07:30\ngiorno 1, lunedì, 07:30\n> \{"do":"owner\.go"[^]*\nfatto\n[^]*Nessun errore fino a giorno 1, lunedì, 07:41/)
})

test('TECNICA 8: se l’errore c’è ancora, rifare il caso si ferma lì, con l’ora prima dell’errore', () => {
  const found: GameCase = { saved: null, start: START, moves: [walk], now: 440_000, message: 'prova' }, read: string[] = []
  const breaks = (): Played => {
    const game = realGame(createGame(START))
    return { ...game, advance: (until) => { if (until > 425_000) throw new Error('la regola rotta'); game.advance(until) } }
  }
  assert.throws(() => replayCase(found, (text) => read.push(text), breaks), /la regola rotta/)
  assert.ok(read.some((text) => text.startsWith('> {"do":"owner.go"')))
  assert.throws(() => replayed({ ...found, moves: [{ ...walk, at: 430_000 }, walk] }), /07:00 è già passato: adesso è .*07:10/)
  assert.throws(() => readCase('{"moves":[]}'), /non c’è un caso da rifare/)
})

test('TECNICA 12: le partite congelate si riaprono con i loro conti e vanno avanti di un giorno', () => {
  const games = frozenGames()
  assert.ok(games.some(({ file }) => file === `first-day.format-${FORMAT}.json`))
  for (const { text } of games) {
    const saved = JSON.parse(text) as SavedGame, state = unpack(saved)
    assert.deepEqual(pack(state).totals, saved.totals)
    advance(state, state.now + 1_440_000)
  }
})
