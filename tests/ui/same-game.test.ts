// L'aspetto non cambia la partita (capitolo 9, AS-137): la stessa partita con le stesse mosse, aperta due volte dalla sua porta con impostazioni
// diverse. Le regole sono quelle vere, nel loro processo; il negozio disegnato non c'è, e le mosse arrivano come le direbbe lui.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { getFurniture } from '@/catalog'
import { createGame, fingerprint } from '@/rules'
import type { OpenWire } from '@/runtime/client'
import { lot } from '@/shared/basics'
import type { ToRules } from '@/shared/envelopes'
import { VOLUMES, type Sounds, type Volumes } from '@/shared/sounds'
import type { World, WorldEvent } from '@/shared/world'
import { openShop, type GameStatus, type OpenShop } from '@/ui/game/open-shop'
import { START, nodeRules } from '../runtime/node-rules'

type Settings = Parameters<World['settings']>[0]
/** Le impostazioni con cui si apre, quelle che si scelgono dopo un po', e i volumi. */
interface Look { readonly first: Settings; readonly later: Settings; readonly volumes: Volumes }
const settled = (): Promise<void> => new Promise((done) => setImmediate(done))
/** Dieci passi sono un minuto di gioco. */
const MINUTE = 10

const kept = { document: globalThis.document, window: globalThis.window }
before(() => {
  const canvas = () => ({ className: '', remove: () => {}, getContext: () => null })
  Object.assign(globalThis, { document: Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true, createElement: canvas }), window: Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720 }) })
})
after(() => { Object.assign(globalThis, kept) })

/** Gioca due ore della stessa partita, sempre con le stesse mosse. Dà com'è finita, e tutto ciò che è arrivato alle regole. */
async function play({ first, later, volumes }: Look): Promise<{ readonly end: string; readonly bought: readonly string[]; readonly minutes: number; readonly told: readonly ToRules[]; readonly drawn: readonly Settings[] }> {
  const state = createGame(START), start = state.now, before = state.furniture.length, node = nodeRules(), told: ToRules[] = [], drawn: Settings[] = []
  node.rules.openReady = () => state
  const openWire: OpenWire = (hear) => { const wire = node.openWire(hear); return { ...wire, post: (message, give) => { told.push(structuredClone(message)); wire.post(message, give) } } }
  let shop: OpenShop | null = null, tell: (event: WorldEvent) => void = () => assert.fail('il mondo non c’è')
  const world = new Proxy({}, { get: (_, what: string) => (given: Settings) => { if (what === 'settings') drawn.push(given); return what === 'open' ? Promise.resolve() : undefined } }) as World
  const silent = new Proxy({}, { get: () => () => {} }) as Sounds
  const close = openShop({ ready: 'questa' }, {
    sounds: silent, place: { append: () => {} } as unknown as HTMLElement, settings: first, opened: () => {},
    tell: (status: GameStatus) => { if (status.is === 'open') ({ shop } = status); else assert.equal(status.is, 'loading', JSON.stringify(status)) },
    createWorld: (_, hear) => { tell = hear; return world }, createStudio: () => ({ draw: () => assert.fail('niente miniature'), close: () => {} }), openWire,
  })
  await settled()
  const { controls, world: seen, sounds } = shop as OpenShop | null ?? assert.fail('la partita non si è aperta')
  const run = async (minutes: number): Promise<void> => { for (let i = 0; i < minutes; i++) node.rules.run(MINUTE, 1); await settled() }
  const buy = async (model: string, col: number, row: number): Promise<void> => {
    controls.take(model, getFurniture(model).price)
    tell({ is: 'place', what: { model }, at: { ...lot(col, row), facing: 2 }, again: false, x: 500, y: 300 })
    await settled()
  }
  await buy('wall-shelf-small', 4, 2)
  controls.pause(false)
  await run(30)
  seen.settings(later)
  sounds.volumes(volumes)
  tell({ is: 'walkTo', cell: lot(6, 8), x: 640, y: 200 })
  await run(20)
  await buy('checkout-compact', 9, 8)
  await run(70)
  assert.deepEqual(node.errors, [])
  close()
  return { end: fingerprint(state), bought: state.furniture.slice(before).map(({ model }) => model), minutes: (state.now - start) / 1000, told, drawn }
}

test('AS-137: con qualità, lingua, volumi e «meno movimento» diversi le stesse mosse danno la stessa partita, e alle regole non arriva niente di tutto questo', async () => {
  const all = (volume: number): Volumes => Object.fromEntries(VOLUMES.map((name) => [name, volume])) as Volumes
  const rich = await play({ first: { quality: 'high', language: 'it', calm: false }, later: { quality: 'medium', language: 'it', calm: false }, volumes: all(100) })
  const plain = await play({ first: { quality: 'low', language: 'en', calm: true }, later: { quality: 'high', language: 'it', calm: false }, volumes: all(0) })
  assert.notDeepEqual(rich.drawn, plain.drawn, 'il negozio disegnato le ha ricevute')
  assert.deepEqual(plain.told, rich.told)
  assert.equal(plain.end, rich.end)
  // la partita è andata avanti davvero: due arredi comprati, e due ore passate
  assert.deepEqual([rich.bought, rich.minutes], [['wall-shelf-small', 'checkout-compact'], 120])
})
