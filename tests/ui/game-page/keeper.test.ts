// Le copie che si fanno da sole, senza browser: regole, vista e processo dei salvataggi sono finti, e il tempo passa solo quando lo dice la prova.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'
import { setImmediate as breathe } from 'node:timers/promises'
import { RulesGone, type GameCopy } from '@/runtime/client'
import type { ByHand, FreshCopy, Kept } from '@/save/client'
import type { PageState } from '@/shared/envelopes'
import { keepSaving, type Keeper } from '@/ui/game-page/keeper'

const PICTURE = Uint8Array.of(0xff, 0xd8, 0xff), VIEW = { camera: { zoom: 3 } } as unknown as PageState

const before = { document: globalThis.document }
let opened: Keeper | null = null
beforeEach(() => { Object.assign(globalThis, { document: Object.assign(new EventTarget(), { hidden: false }) }) })
afterEach(() => {
  opened?.end()
  Object.assign(globalThis, before)
})

/** Una partita aperta. `changes`: quante volte è cambiata; la copia che ne nasce lo dice nel saldo. */
function start(t: TestContext, { first = false, picture = () => Promise.resolve(PICTURE) }: { readonly first?: boolean; readonly picture?: () => Promise<typeof PICTURE | null> } = {}) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 0 })
  // il conto dei due minuti non dipende dall'ora del computer: qui i due orologi vanno insieme
  t.mock.method(performance, 'now', () => Date.now())
  const reported = t.mock.method(console, 'error', () => {}), copies: { at: number; play: number; changes: number; page: PageState | null; picture: FreshCopy['picture']; byHand?: ByHand }[] = []
  const game = { changes: 0, answer: 'kept' as Kept, gone: null as Error | null, page: VIEW as PageState | null }
  const keeper = keepSaving({
    copy: (play, { summary, picture }, byHand) => {
      copies.push({ at: Date.now() / 1_000, play, changes: summary.balance, page: Reflect.get(summary, 'page') as PageState | null, picture, ...(byHand && { byHand }) })
      return Promise.resolve(game.answer)
    },
  }, {
    play: 7, first,
    shop: {
      page: () => game.page,
      world: { picture },
      rules: {
        changes: () => game.changes,
        save: (page) => (game.gone ? Promise.reject(game.gone) : Promise.resolve({ bytes: new Uint8Array(), summary: { balance: game.changes, page } } as unknown as GameCopy)),
      },
    },
  })
  opened = keeper
  return {
    game, keeper, copies, reported: () => reported.mock.calls.map(({ arguments: [error] }) => String(error)),
    /** Passano dei secondi, uno alla volta. */
    async pass(seconds: number, each: () => void = () => {}) {
      for (let second = 0; second < seconds; second++) {
        each()
        t.mock.timers.tick(1_000)
        await breathe()
      }
    },
    /** La pagina si nasconde, o torna in vista. */
    async show(on: boolean) {
      Object.assign(document, { hidden: !on })
      document.dispatchEvent(new Event('visibilitychange'))
      for (let i = 0; i < 5; i++) await breathe()
    },
  }
}

test('PA-30: la prima copia di una partita nuova parte appena si entra, con ciò che si vede e la sua immagine', async (t) => {
  const { copies, keeper, pass, show } = start(t, { first: true })
  assert.equal(keeper.kept, false)
  await breathe()
  await breathe()
  assert.deepEqual(copies, [{ at: 0, play: 7, changes: 0, page: VIEW, picture: PICTURE }])
  assert.deepEqual({ kept: keeper.kept, behind: keeper.behind }, { kept: true, behind: false })
  // non cambia più niente: non ne servono altre
  await pass(600)
  await show(false)
  assert.equal(copies.length, 1)
})
test('una partita riaperta dallo slot 1 la sua copia ce l’ha già: se non cambia niente non se ne fanno', async (t) => {
  const { copies, keeper, pass, show } = start(t)
  assert.deepEqual({ kept: keeper.kept, behind: keeper.behind }, { kept: true, behind: false })
  await pass(600)
  await show(false)
  assert.deepEqual(copies, [])
})

test('PA-88, PA-89: ogni due minuti veri da quando è cambiato qualcosa; finché non cambia niente il tempo non conta', async (t) => {
  const { game, copies, pass } = start(t)
  await pass(300)
  assert.deepEqual(copies, [])
  // in pausa si compra uno scaffale, e basta: la copia arriva due minuti dopo, una volta sola
  game.changes = 1
  await pass(119)
  assert.deepEqual(copies, [])
  await pass(1)
  assert.deepEqual(copies.map(({ at, changes }) => [at, changes]), [[420, 1]])
  await pass(300)
  assert.equal(copies.length, 1)
  // il tempo della partita corre: cambia sempre qualcosa
  await pass(360, () => { game.changes++ })
  assert.deepEqual(copies.slice(1).map(({ at }) => at), [840, 960, 1080])
})

test('PA-89: a pagina nascosta il tempo non conta, e quando il computer dorme nemmeno; tornando si riprende da dov’era', async (t) => {
  const { game, copies, pass, show } = start(t)
  game.changes = 1
  await pass(100)
  await show(false)
  assert.deepEqual(copies.map(({ at }) => at), [100])
  game.changes = 2
  await pass(500)
  assert.equal(copies.length, 1)
  await show(true)
  assert.equal(copies.length, 1)
  await pass(60)
  // otto ore di sonno: per il gioco sono al massimo due secondi
  t.mock.method(performance, 'now', () => Date.now() + 8 * 3_600_000)
  await pass(57)
  assert.equal(copies.length, 1)
  await pass(4)
  assert.equal(copies.length, 2)
})

test('PA-88: una copia ogni volta che la pagina si nasconde, solo se è cambiato qualcosa', async (t) => {
  const { game, copies, show } = start(t)
  await show(false)
  await show(true)
  assert.deepEqual(copies, [])
  game.changes = 3
  await show(false)
  await show(true)
  await show(false)
  assert.deepEqual(copies.map(({ changes }) => changes), [3])
})

test('PA-88: ciò che cambia mentre la copia nasce resta da salvare', async (t) => {
  let arrive: () => void = () => {}
  const { game, keeper, copies, show, pass } = start(t, { picture: () => new Promise((done) => { arrive = () => done(PICTURE) }) })
  game.changes = 5
  await show(false)
  game.changes = 6
  arrive()
  await pass(1)
  assert.equal(copies.length, 1)
  assert.equal(keeper.behind, true)
  await show(false)
  arrive()
  await pass(1)
  assert.equal(copies.length, 2)
  assert.equal(keeper.behind, false)
})

test('l’immagine non ferma mai un salvataggio: se dopo mezzo secondo non è arrivata, la copia parte senza', async (t) => {
  const { game, copies, show, pass } = start(t, { picture: () => new Promise(() => {}) })
  game.changes = 1
  await show(false)
  assert.deepEqual(copies, [])
  await pass(1)
  assert.deepEqual(copies.map(({ picture }) => picture), [null])
})
test('se l’immagine si rompe la copia parte senza, e il guasto si segnala', async (t) => {
  const { game, copies, show, reported } = start(t, { picture: () => Promise.reject(new Error('la scheda grafica non risponde')) })
  game.changes = 1
  await show(false)
  assert.deepEqual(copies.map(({ picture }) => picture), [null])
  assert.deepEqual(reported(), ['Error: la scheda grafica non risponde'])
})

test('PA-91: una copia fatta a mano per lo slot 2 non conta come quella dello slot 1', async (t) => {
  const { game, keeper, copies, show } = start(t), byHand: ByHand = { slot: 2, name: 'Prima del nuovo piano', saw: null }
  game.changes = 1
  assert.equal(await keeper.keep(byHand), 'kept')
  assert.deepEqual(copies.map(({ byHand }) => byHand), [byHand])
  assert.equal(keeper.behind, true)
  assert.equal(await keeper.keep({ slot: 1, name: null, saw: null }), 'kept')
  assert.equal(keeper.behind, false)
  await show(false)
  assert.equal(copies.length, 2)
})

test('una copia non riuscita si rifà due minuti dopo; se le regole si sono fermate non è un errore in più', async (t) => {
  const { game, keeper, copies, reported, pass } = start(t)
  game.changes = 1
  game.gone = new Error('la copia non nasce')
  await pass(121)
  assert.deepEqual([copies.length, reported()], [0, ['Error: la copia non nasce']])
  game.gone = null
  await pass(119)
  assert.equal(copies.length, 1)
  game.changes = 2
  game.answer = 'left'
  await pass(120)
  assert.deepEqual([copies.length, keeper.behind], [2, true])
  game.gone = new RulesGone('le regole si sono fermate')
  await pass(240)
  assert.deepEqual([copies.length, reported().length], [2, 1])
})

test('chiusa la partita non si fa più nessuna copia da sola', async (t) => {
  const { game, keeper, copies, show, pass } = start(t)
  game.changes = 1
  keeper.end()
  await show(false)
  await show(true)
  await pass(300)
  assert.deepEqual(copies, [])
})
