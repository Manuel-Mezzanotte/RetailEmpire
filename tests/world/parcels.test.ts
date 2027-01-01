// Dall'ordine all'arredo pronto (docs/tecnica/negozio-3d.md, 6.4): la sagoma in viaggio, le scatole, l'arredo che cresce mentre lo si monta.
// I numeri delle caselle sono scritti a mano: la casella (5, 5) del lotto va da x 52 a 53 e da z 70 a 71.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DataTexture, InstancedBufferGeometry, Mesh } from 'three'
import type { Change, FurnitureLook, Segment } from '../../src/shared/frame'
import { ACTION } from '../../src/shared/frame'
import { Furniture } from '../../src/world/furniture'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { PARCEL, Parcels, boxSpots } from '../../src/world/parcels'
import { Playback } from '../../src/world/playback'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { blockOf, frame, furniture, segment, snapshot } from './shop'

/** Uno scaffale a parete di due caselle, alto 2 metri; quello di una, alto uguale; e il frigo a due ante. */
const WIDE = 'wall-shelf-large', SMALL = 'wall-shelf-small', FRIDGE = 'fridge-double-door'
const library = new Library(diskModels(), () => {})
await library.want({ furniture: [WIDE, SMALL, FRIDGE], shapes: [PARCEL], building: true })
/** Le partite di `snapshot` cominciano alle 8:00, in minuti. Un secondo vero è un minuto di gioco. */
const START = 480_000
const OWNER = { who: 0, now: { kind: 'owner', avatar: 0, hands: null } } as never

/** Che cosa dicono le regole in un messaggio. Le ore dei tratti qui sono in minuti dalle 00:00; nel messaggio si contano dal suo inizio. */
interface News { readonly changes?: readonly Change[]; readonly segments?: readonly Segment[] }
/** Un negozio con qualcosa di ordinato, e il proprietario. */
function shop(things: readonly FurnitureLook[]) {
  const all = snapshot({ furniture: things.map((now, slot) => ({ slot, now, icon: null })), people: [OWNER], ...blockOf([segment(0)]) }), play = new Playback(all)
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette), standing = new Furniture(library, palette, wardrobe, () => ({ main: '#00836b', second: '#f08019' }))
  standing.between(play.shop.structure)
  for (const { slot, now } of play.shop.furniture.values()) standing.put(slot, now)
  const parcels = new Parcels(wardrobe, palette, standing, library.shape(PARCEL)), [boxes, , sketches, solid] = [...parcels.group.children] as unknown as [Mesh<InstancedBufferGeometry>, Mesh, { children: Mesh[] }, Mesh]
  let step = 1, now = START
  /** Un fotogramma. Dice se le ombre sono da rifare. */
  const draw = (seconds: number, { floor = 0, calm = false } = {}): boolean => {
    play.tick(seconds, (change) => { if (change.is === 'furniture') standing.put(change.slot, change.now) })
    const tiles = standing.update(true, floor)
    return parcels.update(play, { floor, near: true, seconds, calm }) || tiles
  }
  draw(0)
  return {
    standing, parcels, draw,
    /** Va avanti fino a un'ora, in minuti di gioco: un messaggio ogni decimo di secondo, e il primo dice `news`. La vista sta 0,2 secondi indietro. */
    until(time: number, { changes, segments = [] }: News = {}, seen?: (stale: boolean) => void): void {
      for (let first = true; now < time * 1000; first = false) {
        now += 100
        assert.ok(play.receive(frame(++step, now, first ? segments.map((one) => ({ ...one, start: one.start - now / 1000, end: one.end - now / 1000 })) : [], first ? changes : [])))
        for (let i = 0; i < 6; i++) { const stale = draw(1 / 60); seen?.(stale) }
      }
    },
    /** Quanto sono alte le scatole che si vedono, rispetto a una intera. */
    boxes: (): number[] => (boxes.visible ? Array.from({ length: boxes.geometry.instanceCount }, (_, i) => Math.round(boxes.geometry.getAttribute('aSize').getY(i) * 100) / 100) : []),
    /** Quanto si vede la sagoma di un posto, da 0 a 1; e fin dove è montato, in metri. */
    seen(slot: number): { sketch: number; height: number } {
      const kept = standing.waiting.get(slot), { image } = standing.recipe.uniforms.uThings.value as DataTexture
      if (!kept) return { sketch: 0, height: 0 }
      const [, height, sketch] = (image.data as Float32Array).subarray(kept.thing * 5 * 4)
      return { sketch, height }
    },
    drawn: (): { sketch: boolean; solid: boolean; tiles: number } => ({ sketch: sketches.children[0].visible, solid: solid.visible, tiles: standing.group.children.filter((mesh) => mesh.visible).length }),
  }
}
const near = (is: number, wanted: number, much = 0.03): void => { assert.ok(Math.abs(is - wanted) <= much, `${is} invece di ${wanted}`) }

test('CO-55: un arredo consegnato è una scatola di cartone per ogni sua casella', () => {
  const things = [furniture(3, SMALL, 1, [5, 5, 2], { state: 'parcel', built: 0 }), furniture(4, FRIDGE, 1, [8, 5, 1], { state: 'parcel', built: 0 }), furniture(5, SMALL, 2, [5, 9, 2])]
  const { boxes, drawn, seen } = shop(things)
  // una per lo scaffale, due per il frigo, nessuna per lo scaffale già pronto; e niente sagome
  assert.deepEqual([boxes(), seen(0).sketch, seen(1).sketch, drawn().sketch, drawn().solid], [[1, 1, 1], 0, 0, false, false])
  // girato a est, il frigo occupa due caselle una sotto l'altra: (8, 5) e (8, 6)
  assert.deepEqual(boxSpots(things[1], () => null).map(({ x, z }) => [x, z]), [[55.5, 70.5], [55.5, 71.5]])
})

test('CO-55: una scatola non esce dalla sua casella e non entra in un muro, nemmeno se è un po’ storta', () => {
  const { standing } = shop([]), spotAt = (col: number, row: number) => boxSpots(furniture(1, SMALL, 1, [col, row, 2]), (edge) => standing.wallAt(edge))[0]
  /** Quanta aria c'è fra gli angoli di una scatola di 90 centimetri per 90, girata com'è, e ciò che ha intorno. I bordi: ovest, est, nord, sud. */
  const airAt = (col: number, row: number, [west, east, north, south]: readonly number[]): number => {
    const { x, z, turn, wide } = spotAt(col, row), half = 0.45 * wide
    return Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => {
      const atX = x + half * (a * Math.cos(turn) + b * Math.sin(turn)) - col - 47, atZ = z + half * (b * Math.cos(turn) - a * Math.sin(turn)) - row - 65
      return [atX - west, 1 - east - atX, atZ - north, 1 - south - atZ]
    }))
  }
  // in sala e nel retro: ogni angolo resta nella sua casella, e il divisorio fra le colonne 13 e 14 entra di 4 centimetri in tutte e due
  for (let row = 2; row <= 11; row++) for (let col = 2; col <= (row <= 6 ? 20 : 13); col++) {
    const air = airAt(col, row, [col === 14 ? 0.04 : 0, col === 13 && row <= 6 ? 0.04 : 0, 0, 0])
    assert.ok(air >= 0.0099, `nella casella (${col}, ${row}) una scatola passa a ${(air * 100).toFixed(1)} cm da ciò che ha intorno`)
    // quella vicina non è girata allo stesso modo: due scatole pari sembrerebbero disegnate
    assert.notEqual(spotAt(col + 1, row).turn, spotAt(col, row).turn)
  }
  // allo scarico i muri della sala e del retro crescono in fuori, dentro la casella, di 16 centimetri per parte: lì la scatola si stringe
  const air = airAt(14, 7, [0.16, 0, 0.16, 0])
  assert.ok(air >= 0.0099, `allo scarico una scatola passa a ${(air * 100).toFixed(1)} cm dai muri`)
  assert.ok(spotAt(14, 7).wide > 0.85 && spotAt(14, 7).wide < 1, String(spotAt(14, 7).wide))
})

/** Il proprietario monta ciò che sta nel posto 0, da un'ora a un'altra, in minuti. */
const build = (start: number, end: number): Segment => segment(0, { action: ACTION.build, furniture: 0, start, end })
const becomes = (at: number, now: FurnitureLook | null): Change => ({ at: at * 1000, is: 'furniture', slot: 0, now })

test('CO-55 e AS-101: mentre lo si monta l’arredo cresce dal basso, con sopra la sagoma e i minuti che mancano; poi sta fra gli altri', () => {
  const look = furniture(3, WIDE, 1, [5, 5, 2], { state: 'parcel', built: 0 }), { until, boxes, seen, drawn, parcels } = shop([look])
  // comincia alle 8:01 e finisce alle 8:21
  until(481, { segments: [build(481, 501)] })
  assert.deepEqual([boxes(), drawn(), parcels.underWay.length], [[1, 1], { sketch: false, solid: false, tiles: 0 }, 0])
  until(482)
  // le scatole non ci sono più, c'è la sagoma, e l'arredo è appena cominciato
  assert.deepEqual([boxes(), seen(0).sketch, drawn()], [[], 1, { sketch: true, solid: true, tiles: 0 }])
  near(parcels.underWay[0].left, 19_200, 60)
  // alle 8:11 è montato per metà: 2 metri e un centimetro, per 0,5; meno i due decimi di secondo che la vista sta indietro
  until(491)
  near(seen(0).height, 0.98)
  near(parcels.underWay[0].left, 10_200, 60)
  until(500)
  near(seen(0).height, 1.88)
  until(502, { changes: [becomes(501, { ...look, state: 'ready' })], segments: [segment(0, { start: 501, end: 501 })] })
  assert.deepEqual([boxes(), parcels.underWay.length, drawn().sketch, drawn().solid], [[], 0, false, false])
  assert.ok(drawn().tiles > 0, 'pronto, non è entrato nei quadri')
})

test('CO-55: chi smette di montare lascia l’arredo com’è, e chi riprende riparte da lì', () => {
  const look = furniture(3, WIDE, 1, [5, 5, 2], { state: 'parcel', built: 250 }), { until, boxes, seen, parcels } = shop([look])
  // si riapre una partita con uno scaffale montato per un quarto: è già così, non cresce da terra
  assert.deepEqual([boxes(), seen(0).sketch], [[], 1])
  near(seen(0).height, 0.5025, 0.001)
  // gli altri tre quarti in dieci minuti, ma dopo cinque si ferma. Chi si ferma si vede subito, il lavoro fatto un attimo dopo
  until(486, { segments: [build(481, 491)] })
  let least = Infinity
  until(487, { changes: [becomes(486.1, { ...look, built: 625 })], segments: [segment(0, { atOnce: true, start: 486, end: 486 })] }, () => { least = Math.min(least, seen(0).height) })
  assert.ok(least > 1.2, `scende a ${least} metri`)
  near(seen(0).height, 1.25625, 0.001)
  assert.deepEqual([boxes(), parcels.underWay.length, seen(0).sketch], [[], 0, 1])
})

test('CO-57: un arredo pagato e ancora in viaggio è una sagoma ferma; arrivato, le scatole prendono il suo posto', () => {
  const look = furniture(3, FRIDGE, 1, [6, 4, 2], { state: 'ghost', arrives: 482_000 }), { draw, until, boxes, seen, drawn, standing } = shop([look])
  assert.deepEqual([boxes(), seen(0), drawn()], [[], { sketch: 1, height: 0 }, { sketch: true, solid: false, tiles: 0 }])
  // di sopra non si vede
  draw(0.1, { floor: 1 })
  assert.equal(drawn().sketch, false)
  draw(0.1)
  assert.equal(drawn().sketch, true)
  until(482)
  until(483, { changes: [becomes(482, { ...look, state: 'parcel', arrives: undefined, built: 0 })] })
  assert.deepEqual([boxes(), drawn()], [[1, 1], { sketch: false, solid: false, tiles: 0 }])
  // e se lo si vende se ne va
  until(484, { changes: [becomes(483, null)] })
  assert.deepEqual([boxes(), standing.waiting.size], [[], 0])
})

test('negozio-3d, 6.4: le scatole compaiono e si chiudono in tre decimi di secondo; con «riduci movimento», di colpo', () => {
  for (const calm of [false, true]) {
    const look = furniture(3, FRIDGE, 1, [6, 4, 2], { state: 'ghost' }), { standing, draw, boxes, seen } = shop([look])
    standing.put(0, { ...look, state: 'parcel', built: 0 })
    draw(0.1, { calm })
    assert.equal(seen(0).sketch < 1 && seen(0).sketch > 0, !calm)
    const [first] = boxes()
    assert.equal(first < 1, !calm)
    for (let i = 0; i < 3; i++) draw(0.1, { calm })
    assert.deepEqual([boxes(), seen(0).sketch], [[1, 1], 0])
  }
})

test('negozio-3d, 4.4: le ombre si rifanno quando qualcosa cambia o cresce di cinque centimetri, non a ogni fotogramma', () => {
  const { until } = shop([furniture(3, WIDE, 1, [5, 5, 2], { state: 'parcel', built: 0 })])
  let stale = 0
  const count = (now: boolean): void => { if (now) stale++ }
  until(481, {}, count)
  assert.equal(stale, 0)
  // quaranta minuti per due metri: cinque centimetri ogni secondo
  until(482, { segments: [build(481, 521)] })
  until(492, {}, count)
  assert.ok(stale >= 9 && stale <= 11, `${stale} volte in dieci secondi`)
})
