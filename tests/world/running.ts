// Il negozio finto che va da solo, con le persone, la merce e i gesti veri ma senza schermo: per provare ciò che si vede a ogni fotogramma.
import type { WebGLRenderer } from 'three'
import type { Mesh } from 'three'
import { STEP, getFurniture } from '../../src/catalog'
import type { NewGame } from '../../src/shared/envelopes'
import type { Change } from '../../src/shared/frame'
import { NONE } from '../../src/shared/frame'
import type { SoundName } from '../../src/shared/sounds'
import { FakeShop } from '../../src/stand-in/rules'
import type { AnyShop } from '../../src/stand-in/world'
import { Cast } from '../../src/world/cast'
import { Furniture, companyOf } from '../../src/world/furniture'
import type { Loose } from '../../src/world/goods'
import { Goods, crateFor, shapeKey } from '../../src/world/goods'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import { OPEN } from '../../src/world/model'
import { Library } from '../../src/world/models'
import type { Source } from '../../src/world/noises'
import { Palette } from '../../src/world/palette'
import { Playback } from '../../src/world/playback'
import type { Level } from '../../src/world/quality'
import { LEVELS } from '../../src/world/quality'
import { Stock } from '../../src/world/stock'
import { diskModels } from './disk'

const FRAME = 1 / 60
const GAME: NewGame = { shop: 'Prova', symbol: 0, main: 24, second: 25, avatar: 0, difficulty: 'normal', seed: 1, game: 'stand-in' }

/** Quel poco di pagina e di scheda grafica che serve a dipingere i visi: qui nessuno li guarda. */
const nothing = (): void => {}
const pen = new Proxy({}, { get: () => nothing, set: () => true })
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) }, Path2D: class {} })
const gl = { initTexture: nothing, copyTextureToTexture: nothing } as unknown as WebGLRenderer

/**
 * `from`: da quanti secondi il negozio è aperto. Le persone sono quelle del file vero, gli arredi e le confezioni anche, dove ci sono. Con
 * `RealShop` le regole sono quelle vere. Senza dirlo, la qualità è Alta.
 */
export async function runningShop(from = 0, rules: AnyShop = new FakeShop(GAME), level: Level = LEVELS.high) {
  const start = rules.now + Math.round((from * 1000) / STEP) * STEP
  rules.paused = false
  while (rules.now < start) rules.advance(rules.now + STEP)
  rules.takeFrame()
  const play = new Playback({ step: 0, pace: 1, ...rules.snapshot() }), library = new Library(diskModels(), nothing)
  const looks = [...play.shop.furniture.values()], shelved = looks.flatMap(({ now }) => now.shelves.flatMap(({ product }) => (product ? [product] : [])))
  await library.want({ furniture: looks.map(({ now }) => now.model), shapes: shelved.flatMap((product) => [shapeKey(product), `shapes/${crateFor(product)}${OPEN}`]), building: true, people: true })
  if (!library.people) throw new Error('manca public/models/people.glb')

  const palette = new Palette(), wardrobe = new Wardrobe(level, palette), labels = { texture: null } as unknown as Layers
  const furniture = new Furniture(library, palette, wardrobe, () => companyOf(play.shop))
  const goods = new Goods((key) => library.shape(key), palette, wardrobe, { packs: labels, crates: labels }, () => ({ main: '#ffffff', second: '#000000', layer: 0 }), level.always)
  // ciò che si muove fuori dai ripiani, in questo istante
  const loose = new Set<Loose>(), carry = goods.carry.bind(goods), drop = goods.drop.bind(goods)
  goods.carry = (one) => { loose.add(one); return carry(one) }
  goods.drop = (one) => { loose.delete(one); drop(one) }
  const shown = new Map<string, number>()
  const stock = new Stock((slot, shelf) => play.shop.shelf(slot, shelf), (slot, shelf, { product, units }) => {
    const kept = furniture.get(slot)
    shown.set(`${slot}:${shelf}`, units)
    if (slot === NONE) goods.lay(shelf, play.shop.structure.dockCells[shelf - 1], { product, units })
    if (kept) goods.put(slot, shelf, kept.at, kept.model, product, units, getFurniture(kept.look.model))
  })
  furniture.between(play.shop.structure)
  const dock = (): void => play.shop.dock.forEach((_, i) => stock.refresh(NONE, i + 1))
  for (const { slot, now } of looks) { furniture.put(slot, now); now.shelves.forEach((_, i) => stock.refresh(slot, i + 1)) }
  dock()
  const heard: { readonly name: SoundName; readonly time: number; readonly at: Source }[] = [], cast = new Cast(gl, level, library.people, play, furniture, goods, stock, (name, at) => { heard.push({ name, time: play.clock.time, at }) })

  let step = 0, owed = 0
  return {
    rules, play, cast, furniture, goods, loose,
    /** Ciò che si potrebbe sentire dei gesti: che cosa, quando e dove. */
    heard,
    /** Quanti pezzi si vedono su un ripiano, o in un posto dello scarico: lì l'arredo è `NONE`. */
    seen: (slot: number, shelf: number): number => shown.get(`${slot}:${shelf}`) ?? 0,
    /** Quante persone hanno addosso un pezzo, per esempio la busta. */
    wearing(shape: string): number {
      const mesh = cast.group.children.find(({ name }) => name === shape) as Mesh | undefined
      return mesh ? (mesh.geometry as unknown as { instanceCount: number }).instanceCount : 0
    },
    /** Va avanti di `seconds` secondi, un sessantesimo alla volta. `each` guarda ogni fotogramma, con le novità che si sono appena viste. */
    run(seconds: number, each: (news: readonly Change[]) => void = nothing): void {
      for (let i = 0; i < Math.round(seconds / FRAME); i++) {
        for (owed += FRAME * 1000; owed >= STEP; owed -= STEP) {
          rules.advance(rules.now + STEP)
          play.receive({ step: ++step, pace: 1, ...rules.takeFrame() })
        }
        const news: Change[] = []
        play.tick(FRAME, (change) => {
          news.push(change)
          if (change.is === 'furniture') furniture.put(change.slot, change.now)
          else if (change.is === 'shelf') stock.refresh(change.furniture, change.shelf)
          else if (change.is === 'dock') dock()
          cast.changed(change)
        })
        cast.update(FRAME, true)
        furniture.update(true, 0)
        goods.update(true)
        each(news)
      }
    },
  }
}
