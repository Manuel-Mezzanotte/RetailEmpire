// La porta della schermata del negozio, senza browser: le regole e il mondo sono finti, e rispondono quando lo dice la prova.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'
import type { FromRules, ToRules } from '@/shared/envelopes'
import type { Snapshot } from '@/shared/snapshot'
import type { Sounds } from '@/shared/sounds'
import type { World, WorldEvent } from '@/shared/world'
import { openShop, type GameStatus, type OpenShop } from '@/ui/game/open-shop'

const SNAPSHOT = { step: 0 } as unknown as Snapshot, LATER = { step: 9, shop: { state: 'open' } } as unknown as Snapshot
const CAMERA = { x: 1 } as unknown as NonNullable<Extract<FromRules, { kind: 'opened' }>['page']>['camera']
const settled = (): Promise<void> => new Promise((done) => setImmediate(done))

// di un browser qui servono solo la tela, quanto è grande la finestra, e i due posti dove si ascolta se è in vista
const kept = { document: globalThis.document, window: globalThis.window }
let canvases = 0
beforeEach(() => {
  canvases = 0
  const canvas = () => ({ className: '', remove: () => { canvases-- }, getContext: () => null })
  Object.assign(globalThis, { document: Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true, createElement: canvas }), window: Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720 }) })
})
afterEach(() => { Object.assign(globalThis, kept) })

/** Apre una partita con le regole e il mondo finti. `said`: che cosa sente chi l'ha aperta. */
function start(t: TestContext) {
  const said: string[] = [], sent: ToRules[] = [], drawn: string[] = [], heard: string[] = [], reported = t.mock.method(console, 'error', () => {})
  const on = { rules: true, world: true, studio: true, opened: 0 }
  let hear: (message: FromRules) => void = () => assert.fail('le regole non sono collegate'), tellPage: (event: WorldEvent) => void = () => assert.fail('il mondo non c’è')
  let ready: { done(): void; fail(error: Error): void } | null = null, shop: OpenShop | null = null
  const world = {
    covered: () => drawn.push('covered'),
    settings: ({ quality, language }: { quality: string; language: string }) => drawn.push(`settings ${quality} ${language}`),
    open: (all: Snapshot, camera: unknown) => {
      drawn.push(`open ${all.step} ${camera ? 'con la vista' : 'senza vista'}`)
      return new Promise<void>((done, fail) => { ready = { done, fail } })
    },
    frame: () => drawn.push('frame'),
    close: () => { on.world = false },
  } as unknown as World
  const sounds = new Proxy({}, { get: (_, what: string) => (...given: unknown[]) => void heard.push([what, ...given.map((one) => (typeof one === 'object' ? JSON.stringify(one) : one))].join(' ')) }) as Sounds
  const close = openShop({ ready: 'first-day' }, {
    sounds,
    place: { append: () => { canvases++ } } as unknown as HTMLElement,
    settings: { quality: 'medium', language: 'it', calm: false },
    tell: (status: GameStatus) => {
      if (status.is === 'open') ({ shop } = status)
      said.push('doing' in status ? `${status.is} ${status.doing} ${status.done}` : 'message' in status ? `${status.is}: ${status.message}` : 'why' in status ? `${status.is}: ${status.why}` : status.is)
    },
    opened: () => { on.opened++ },
    createWorld: (_, tell) => { tellPage = tell; return world },
    createStudio: () => ({ draw: () => assert.fail('qui nessuno chiede miniature'), close: () => { on.studio = false } }),
    openWire: (listen) => { hear = listen; return { post: (message) => sent.push(message), close: () => { on.rules = false } } },
  })
  return {
    said, sent, drawn, heard, on, close, reported: () => reported.mock.calls.map(({ arguments: [error] }) => error instanceof Error ? error.message : String(error)),
    rules: (message: FromRules) => hear(message), world: (event: WorldEvent) => tellPage(event),
    /** La partita aperta, come la riceve chi l'ha aperta. */
    shop: () => shop ?? assert.fail('nessuno ha ancora detto «aperta»'),
    /** Le regole aprono la partita. Una nuova non ha una vista da ritrovare. */
    answer: async (camera: typeof CAMERA | null = CAMERA) => { hear({ kind: 'opened', snapshot: SNAPSHOT, page: camera && { camera } } as unknown as FromRules); await settled() },
    /** Il mondo ha finito di prepararla, o non ci riesce. */
    drawnAll: async (error?: Error) => { assert.ok(ready, 'il mondo non sta aprendo niente'); if (error) ready.fail(error); else ready.done(); await settled() },
  }
}

test('la porta del negozio: chiede la partita, la fa vedere dal punto in cui era la vista, e dice a che punto è', async (t) => {
  const shop = start(t)
  assert.deepEqual(shop.sent.map(({ kind }) => kind), ['visible', 'open'])
  assert.deepEqual(shop.sent[1], { kind: 'open', saved: null, start: null, ready: 'first-day' })
  await shop.answer()
  shop.world({ is: 'loading', doing: 'download', done: 400 })
  shop.world({ is: 'loading', doing: 'prepare', done: 900 })
  assert.equal(shop.on.opened, 0, 'aperta prima di vedersi')
  await shop.drawnAll()
  // quanto coprono le barre lo sa prima di aprire: la prima inquadratura ne tiene conto
  assert.deepEqual(shop.drawn, ['covered', 'settings medium it', 'open 0 con la vista'])
  assert.deepEqual(shop.said, ['loading download 0', 'loading download 400', 'loading prepare 900', 'open'])
  assert.equal(shop.on.opened, 1)
})

test('la porta del negozio: chi salva sa com’è la vista: quella con cui si è aperta, poi l’ultima che il negozio ha detto', async (t) => {
  const other = { x: 2 } as unknown as typeof CAMERA
  const saved = start(t)
  await saved.answer()
  await saved.drawnAll()
  assert.deepEqual(saved.shop().page(), { camera: CAMERA })
  saved.world({ is: 'camera', camera: other })
  assert.deepEqual(saved.shop().page(), { camera: other })
  const fresh = start(t)
  await fresh.answer(null)
  await fresh.drawnAll()
  assert.equal(fresh.shop().page(), null)
  // anche la prima inquadratura, se il negozio la dice mentre si apre
  const early = start(t)
  await early.answer()
  early.world({ is: 'camera', camera: other })
  await early.drawnAll()
  assert.deepEqual(early.shop().page(), { camera: other })
})

test('la porta del negozio: a partita aperta gira al mondo ciò che dicono le regole, e alle regole ciò che chiede il mondo', async (t) => {
  const shop = start(t)
  await shop.answer()
  await shop.drawnAll()
  shop.rules({ kind: 'frame', frame: { step: 1 } } as unknown as FromRules)
  // dopo un salto o un messaggio perso arriva tutto da capo: la vista resta dov'è
  shop.rules({ kind: 'snapshot', snapshot: LATER } as unknown as FromRules)
  assert.deepEqual(shop.drawn.slice(3), ['frame', 'open 9 senza vista'])
  const segments = new ArrayBuffer(8)
  shop.world({ is: 'spare', segments })
  shop.world({ is: 'resync' })
  assert.deepEqual(shop.sent.slice(2), [{ kind: 'spare', segments }, { kind: 'resync' }])
  await shop.drawnAll(new Error('la scheda grafica non risponde'))
  assert.equal(shop.said.at(-1), 'stopped: la scheda grafica non risponde')
})

test('SC-137: di un salto le regole dicono a che ora è arrivato; poi arriva il negozio intero, e si legge il riepilogo', async (t) => {
  const shop = start(t)
  await shop.answer()
  await shop.drawnAll()
  const { controls } = shop.shop()
  shop.drawn.length = 0
  shop.rules({ kind: 'skipping', now: 5, until: 9 })
  assert.deepEqual([controls.now().skipping, shop.drawn], [{ from: 5, now: 5, until: 9 }, []])
  shop.rules({ kind: 'snapshot', snapshot: LATER })
  assert.deepEqual([controls.now().skipping, controls.now().open, shop.drawn.includes('open 9 senza vista')], [null, { is: 'opening', show: 'skipped' }, true])
})

test('AS-111: ciò che succede nel negozio arriva ai suoni con il posto in cui nasce, e così da dove si guarda e quanta gente c’è lì; chiuso, tace', async (t) => {
  const shop = start(t)
  await shop.answer()
  await shop.drawnAll()
  shop.world({ is: 'sound', name: 'truckLeave', at: { x: 70, z: 75.5 }, from: 1.5 })
  shop.world({ is: 'ears', ears: { x: 1, z: 2, distance: 20, turn: 0, people: 3 } })
  assert.deepEqual(shop.heard.splice(0), ['play truckLeave {"x":70,"z":75.5} 1.5', 'ears {"x":1,"z":2,"distance":20,"turn":0,"people":3}'])
  shop.close()
  assert.deepEqual(shop.heard, ['hush shop'])
})

test('AS-116: finito il salto si sente l’apertura, se il negozio ha aperto; se è ancora chiuso, o la pagina è nascosta, niente', async (t) => {
  const shop = start(t)
  await shop.answer()
  await shop.drawnAll()
  const skip = (snapshot: Snapshot): string[] => {
    shop.rules({ kind: 'skipping', now: 5, until: 9 })
    shop.rules({ kind: 'snapshot', snapshot })
    return shop.heard.splice(0)
  }
  assert.deepEqual(skip(LATER), ['hush shop', 'play shopOpen'])
  assert.deepEqual(skip({ step: 9, shop: { state: 'closed' } } as unknown as Snapshot), ['hush shop'])
  Object.assign(document, { hidden: true })
  assert.deepEqual(skip(LATER), [])
  Object.assign(document, { hidden: false })
  // uno stato completo che non viene da un salto non dice niente
  shop.rules({ kind: 'snapshot', snapshot: LATER })
  assert.deepEqual(shop.heard, [])
  shop.close()
})

test('la porta del negozio: se le regole si fermano a partita aperta lo dice una volta sola, con la causa vera', async (t) => {
  const shop = start(t)
  await shop.answer()
  await shop.drawnAll()
  shop.rules({ kind: 'stopped', code: 'PA-1', step: 7, message: 'il saldo non torna', moves: [] })
  await settled()
  assert.deepEqual(shop.said.slice(1), ['open', 'stopped: il saldo non torna'])
  assert.deepEqual(shop.reported(), ['il saldo non torna'])
})

test('la porta del negozio: se le regole si fermano mentre si apre, o il disegno si rompe, non dice mai «aperta»', async (t) => {
  const rules = start(t)
  rules.rules({ kind: 'stopped', code: 'PA-1', step: 0, message: 'il saldo non torna', moves: [] })
  await settled()
  assert.deepEqual(rules.said, ['loading download 0', 'stopped: il saldo non torna'])
  assert.deepEqual(rules.reported(), ['il saldo non torna'], 'lo stesso errore è segnalato due volte')

  const world = start(t)
  await world.answer()
  world.world({ is: 'broken', message: 'manca un modello' })
  // il disegno finisce lo stesso di aprirsi
  await world.drawnAll()
  assert.deepEqual(world.said, ['loading download 0', 'stopped: manca un modello'])
  assert.equal(world.on.opened, 0)
  assert.deepEqual(world.reported(), [], 'il negozio 3D l’ha già segnalato lui')
})

test('TECNICA 8: se la scheda grafica si ferma il negozio va in pausa, e quando torna ci resta: riparte solo se lo decide chi gioca', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const shop = start(t)
  await shop.answer()
  await shop.drawnAll()
  const pauses = () => shop.sent.flatMap((message) => (message.kind === 'command' ? [message.command] : []))
  shop.world({ is: 'lost' })
  t.mock.timers.tick(9_900)
  shop.world({ is: 'back' })
  t.mock.timers.tick(60_000)
  await settled()
  assert.deepEqual(pauses(), [{ do: 'time.pause', on: true }])
  assert.deepEqual([shop.said.at(-1), shop.reported()], ['open', []])
  // e se capita di nuovo si ricomincia ad aspettare da capo
  shop.world({ is: 'lost' })
  t.mock.timers.tick(9_900)
  assert.equal(shop.said.at(-1), 'open')
  t.mock.timers.tick(100)
  await settled()
  assert.deepEqual([shop.said.at(-1), shop.reported()], ['stopped: la scheda grafica si è fermata e non è tornata', ['la scheda grafica si è fermata e non è tornata']])
})

test('TECNICA 8: se la scheda grafica si ferma mentre si apre non c’è niente da mettere in pausa; con la pagina nascosta non ci si arrende', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const early = start(t)
  early.world({ is: 'lost' })
  assert.deepEqual(early.sent.map(({ kind }) => kind), ['visible', 'open'])
  t.mock.timers.tick(10_000)
  assert.equal(early.said.at(-1), 'stopped: la scheda grafica si è fermata e non è tornata')

  const hidden = start(t)
  await hidden.answer()
  await hidden.drawnAll()
  Object.assign(document, { hidden: true })
  hidden.world({ is: 'lost' })
  t.mock.timers.tick(600_000)
  assert.equal(hidden.said.at(-1), 'open')
  // si torna a guardarla: ha altri dieci secondi
  Object.assign(document, { hidden: false })
  t.mock.timers.tick(10_000)
  assert.equal(hidden.said.at(-1), 'stopped: la scheda grafica si è fermata e non è tornata')

  // chi chiude mentre si aspetta non sente più niente, e il conto dei dieci secondi si ferma
  const closed = start(t)
  await closed.answer()
  await closed.drawnAll()
  closed.world({ is: 'lost' })
  closed.close()
  Object.defineProperty(document, 'hidden', { get: () => assert.fail('chiusa la partita, i dieci secondi vanno ancora avanti') })
  t.mock.timers.tick(60_000)
  assert.equal(closed.said.at(-1), 'open')
})

// SC-25 è di Account: qui c'è solo ciò che la sua schermata ha bisogno di sentire
test('la porta del negozio: se il codice del negozio 3D non arriva, dopo dieci secondi si smette di aspettare e lo si dice', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const said: string[] = [], reported = t.mock.method(console, 'error', () => {}), nobody = () => assert.fail('il negozio non c’è: non si apre niente')
  Object.assign(window, { stop: () => said.push('le richieste senza risposta si lasciano perdere') })
  openShop({ ready: 'first-day' }, {
    place: { append: () => {} } as unknown as HTMLElement, settings: { quality: 'medium', language: 'it', calm: false }, sounds: { hush: () => {} } as unknown as Sounds,
    tell: (status) => said.push('message' in status ? `${status.is}: ${status.message}` : status.is), opened: nobody, openWire: nobody,
  })
  // qui il codice arriva davvero, ma dopo: il tempo della prova passa tutto prima che il file sia letto
  t.mock.timers.tick(10_000)
  await settled()
  assert.deepEqual([said, reported.mock.callCount()], [['loading', 'le richieste senza risposta si lasciano perdere', 'stopped: il sito non ha risposto in 10 secondi'], 1])
  // arrivato in ritardo, non apre più niente
  await import('@/world')
  await settled()
  assert.equal(said.length, 3)
})

test('la porta del negozio: chiusa a ogni passo dell’apertura spegne tutto, e da lì in poi non dice più niente', async (t) => {
  const steps: Readonly<Record<string, (shop: ReturnType<typeof start>) => Promise<void>>> = {
    'prima che le regole rispondano': async () => {},
    'mentre il mondo si prepara': async (shop) => { await shop.answer() },
    'a partita aperta': async (shop) => { await shop.answer(); await shop.drawnAll() },
  }
  for (const [when, go] of Object.entries(steps)) {
    const shop = start(t)
    await go(shop)
    const before = [...shop.said]
    shop.close()
    assert.deepEqual({ ...shop.on, opened: 0, canvases }, { rules: false, world: false, studio: false, opened: 0, canvases: 0 }, when)
    // ciò che era già partito arriva lo stesso, e non interessa più a nessuno
    if (when === 'mentre il mondo si prepara') await shop.drawnAll()
    shop.world({ is: 'loading', doing: 'prepare', done: 500 })
    shop.world({ is: 'broken', message: 'la tela non c’è più' })
    await settled()
    assert.deepEqual(shop.said, before, when)
    assert.deepEqual(shop.reported(), [], when)
  }
})

test('la porta del negozio: una partita che non si apre dice perché, e non arriva al mondo', async (t) => {
  const shop = start(t)
  shop.rules({ kind: 'cannotOpen', why: 'newer' })
  await settled()
  assert.deepEqual(shop.said, ['loading download 0', 'cannotOpen: newer'])
  assert.deepEqual(shop.drawn, ['covered', 'settings medium it'])
})
