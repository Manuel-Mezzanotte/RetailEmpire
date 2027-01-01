// I colori del negozio (docs/progetto/9-aspetto.md, AS-16…22; 1-partita.md, PA-22): dove vanno il principale e il secondario, che cosa è bianco e
// che cosa resta grigio. I valori sono riscritti a mano dalle tabelle del progetto, i modelli sono quelli veri.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Material, Mesh } from 'three'
import { Triangle, Vector3 } from 'three'
import { getFurniture } from '../../src/catalog'
import type { CatalogId, Edge, Tint } from '../../src/shared/basics'
import type { Zone } from '../../src/shared/models'
import { COMPANY_TINTS, DARK_INK, TINTS } from '../../src/shared/tints'
import { BUILDING_COLORS, Building, buildingIn } from '../../src/world/building'
import { colorOf, companyOf } from '../../src/world/furniture'
import { GROUND_COLORS } from '../../src/world/ground'
import { Wardrobe } from '../../src/world/materials'
import type { Form, Model, Shape } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette, bytesOf } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { paintWith, partsOf } from '../../src/world/painting'
import { diskModels } from './disk'
import { startStructure } from './shop'

/** Gli arredi della sala nella fase 1, e quelli del retro. */
const SALES: readonly CatalogId[] = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door', 'checkout-compact'], BACK: readonly CatalogId[] = ['storage-rack-small', 'cold-storage-rack']
/** AS-18, colonna «Arredi della sala», con i nomi che le parti hanno nei modelli. */
const MAIN = ['edges', 'bands', 'front'], SECOND = ['handles', 'numberSign'], LIGHT = ['structure', 'shelves', 'frame', 'panels', 'shell', 'counter', 'body']
const GREEN = 24, ORANGE = 25, PURPLE = 28, RED = 16

const library = new Library(diskModels(), (key) => { assert.fail(`manca ${key}`) })
await library.want({ furniture: [...SALES, ...BACK], building: true })
const modelOf = (id: CatalogId): Model => library.furniture(id) ?? assert.fail(`manca ${id}`)
/** Le parti che si possono ridipingere, come le chiama il catalogo. */
const parts = (id: CatalogId): readonly Zone[] => { const { paintable } = getFurniture(id); return modelOf(id).zones.filter(({ name }) => paintable.includes(name)) }
/** Bianco o grigio: i tre colori sono quasi uguali fra loro. Chiaro: nessuno sotto 190 su 255. */
const isGrey = (color: string): boolean => { const bytes = bytesOf(color); return Math.max(...bytes) - Math.min(...bytes) < 24 }
const isLight = (color: string): boolean => Math.min(...bytesOf(color)) >= 190

test('AS-17: i sei colori aziendali, ognuno con la scritta che ci si legge sopra', () => {
  assert.deepEqual(COMPANY_TINTS.map((tint) => [TINTS[tint].color, TINTS[tint].ink]), [
    ['#008577', 'white'], ['#ff9433', 'dark'], ['#225787', 'white'], ['#a73d63', 'white'], ['#6b599b', 'white'], ['#103536', 'white'],
  ])
  assert.equal(DARK_INK, '#103536')
})

test('AS-16: il primo giorno la sala è crema e fuori è bianco, con la fascia e il filo del negozio; il retro è bianco e basta', () => {
  const rows: Readonly<Record<string, string>>[] = [], palette = new Palette(), add = palette.add.bind(palette)
  palette.add = (zones, color) => { rows.push(Object.fromEntries(zones.map((zone) => [zone.name, color(zone)]))); return add(zones, color) }
  const pack = library.building ?? assert.fail('manca building.glb'), building = new Building(pack, palette, new Wardrobe(LEVELS.high, palette), () => buildingIn(companyOf({ main: GREEN, second: ORANGE })))
  building.show(startStructure(), 0)
  // le due facce di ogni muro: la parete, la fascia in basso, il filo in alto
  const faces = new Set(rows.flatMap((row) => ['out', 'in'].map((side) => [row[`${side}_wall`], row[`${side}_band`], row[`${side}_trim`]].join(' '))))
  assert.deepEqual([...faces].sort(), ['#f4f5f2 #008577 #ff9433', '#f4f5f2 #f4f5f2 #f4f5f2', '#fff5e0 #008577 #ff9433'])
  assert.ok(isLight(BUILDING_COLORS.frame) && isGrey(BUILDING_COLORS.frame), 'le cornici sono bianche')
  // la fascia arriva a 60 centimetri, e il filo sta in alto
  const heights = (shape: Shape | null, start: string): readonly number[] => { const out: number[] = []; if (shape) for (let i = 0; i < shape.at.length / 3; i++) if (pack.zones[shape.data[i * 4]].start === start) out.push(shape.at[i * 3 + 1]); return out }
  const wall = pack.pieces.get('wall')?.near.opaque ?? assert.fail('manca il muro'), band = heights(wall, 'band'), trim = heights(wall, 'trim')
  assert.ok(Math.abs(Math.max(...band) - 0.6) < 0.001 && Math.min(...band) < 0.1, `la fascia va da ${Math.min(...band)} a ${Math.max(...band)}`)
  assert.ok(Math.min(...trim) > 2.8 && Math.max(...trim) - Math.min(...trim) < 0.1, 'il filo è sottile, vicino al soffitto')
  const { sales, back, asphalt, pavement } = GROUND_COLORS
  assert.deepEqual([sales, back, asphalt, pavement], ['#cbd3d3', '#99a5a7', '#5b6467', '#cfcabf'])
})

test('AS-18: negli arredi della sala bordi, fasce e frontale hanno il colore principale, maniglie e cartello il secondario; il resto è bianco o grigio chiaro', () => {
  let main = 0, second = 0
  for (const id of SALES) for (const { name, start } of modelOf(id).zones) {
    if (MAIN.includes(name)) { main++; assert.equal(start, 'main', `${id}, ${name}`) }
    else if (SECOND.includes(name)) { second++; assert.equal(start, 'second', `${id}, ${name}`) }
    else {
      assert.equal(start[0], '#', `${id}: ${name} ha un colore del negozio`)
      // anche le parti che si dipingono e non sono nella tabella; piedini, vetri e schermi no
      if (LIGHT.includes(name) || getFurniture(id).paintable.includes(name)) assert.ok(isGrey(start) && isLight(start), `${id}, ${name} è ${start}`)
    }
  }
  assert.deepEqual([main, second], [6, 3])
})

test('AS-19: gli arredi del retro sono grigi, senza i colori del negozio', () => {
  for (const id of BACK) {
    assert.ok(parts(id).length > 0, id)
    for (const { name, start } of modelOf(id).zones) assert.ok(start !== 'main' && start !== 'second', `${id}, ${name}`)
    for (const { name, start } of parts(id)) assert.ok(isGrey(start), `${id}, ${name} è ${start}`)
  }
})

test('AS-20: dove i due colori del negozio si avvicinano c’è sempre una riga di un altro colore, larga almeno due centimetri e mezzo', () => {
  const both: string[] = [], pack = library.building ?? assert.fail('manca building.glb')
  const look = (what: string, zones: readonly Zone[], { opaque, glass }: Form): void => {
    // ogni triangolo dei due colori, con i suoi tre angoli
    const main: Triangle[] = [], second: Triangle[] = []
    for (const shape of [opaque, glass]) if (shape) for (let i = 0; i < shape.index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((n) => new Vector3().fromArray(shape.at, shape.index[i + n] * 3)), { start } = zones[shape.data[shape.index[i] * 4]]
      if (start === 'main' || start === 'band') main.push(new Triangle(a, b, c))
      else if (start === 'second' || start === 'trim') second.push(new Triangle(a, b, c))
    }
    if (!main.length || !second.length) return
    both.push(what)
    let least = Infinity
    const to = new Vector3()
    for (const [from, others] of [[main, second], [second, main]] as const) for (const { a, b, c } of from) for (const other of others) for (const corner of [a, b, c]) least = Math.min(least, other.closestPointToPoint(corner, to).distanceTo(corner))
    assert.ok(least >= 0.025, `${what}: fra i due restano ${(least * 100).toFixed(1)} centimetri`)
  }
  for (const id of SALES) look(id, modelOf(id).zones, modelOf(id).near)
  for (const [name, { near }] of pack.pieces) look(name, pack.zones, near)
  for (const what of ['fridge-single-door', 'fridge-double-door', 'checkout-compact', 'wall', 'door-leaf']) assert.ok(both.includes(what), `${what} li ha tutti e due`)
})

test('PA-22, AS-22: un arredo nuovo arriva nei colori del momento; una parte dipinta a mano tiene i suoi', () => {
  for (const [main, second] of [[GREEN, ORANGE], [PURPLE, GREEN]] as const) {
    const company = companyOf({ main, second })
    assert.deepEqual([company.main, company.second], [TINTS[main].color, TINTS[second].color])
    for (const id of SALES) for (const zone of modelOf(id).zones) {
      const wanted = zone.start === 'main' ? TINTS[main].color : zone.start === 'second' ? TINTS[second].color : zone.start
      assert.equal(colorOf(zone, company), wanted, `${id}, ${zone.name}`)
      // giallo a mano: resta giallo, e le altre parti no
      assert.equal(colorOf(zone, company, { paint: { edges: { color: 18, finish: 0 } } }), zone.name === 'edges' ? '#f0bf3c' : wanted)
    }
  }
})

test('CO-114: dipinti i muri di una finestra, il vetro resta trasparente e della sua tinta; e nessun arredo ha un vetro che si possa colorare', () => {
  // una finestra e basta: anche le ante delle porte hanno un vetro
  const pack = library.building ?? assert.fail('manca building.glb'), window: Edge = { col: 53, row: 78, floor: 0, side: 'north' }
  const structure = { ...startStructure(), edges: [{ edge: window, piece: 'structure-wall-with-window', opens: false, back: 0 }] }
  /** Le zone del vetro di quella finestra, con il colore che hanno, e di che materiale è fatto. */
  const glassWith = (tint: Tint | null): { readonly colors: readonly string[]; readonly material: Material; readonly walls: readonly string[] } => {
    const walls = new Set<string>(), palette = new Palette(), rows = new Map<number, Readonly<Record<string, string>>>(), add = palette.add.bind(palette)
    palette.add = (zones, color) => { const row = add(zones, color); rows.set(row, Object.fromEntries(zones.map((zone) => [zone.name, color(zone)]))); return row }
    const building = new Building(pack, palette, new Wardrobe(LEVELS.high, palette), () => buildingIn(companyOf({ main: GREEN, second: ORANGE })))
    building.show(tint === null ? structure : paintWith(structure, partsOf(structure, [0, 1].map((side) => ({ wall: window, side: side as 0 | 1 }))), tint).structure, 0)
    const glass = building.group.children.map((mesh) => mesh as Mesh).find(({ material }) => (material as Material).transparent) ?? assert.fail('il vetro non si vede')
    const zone = glass.geometry.getAttribute('aData'), row = glass.geometry.getAttribute('aRows'), colors = new Set<string>()
    for (let i = 0; i < zone.count; i++) {
      const colorsHere = rows.get(row.getX(i)) ?? assert.fail(`la riga ${row.getX(i)} non c’è`)
      colors.add(colorsHere[pack.zones[zone.getX(i)].name])
      for (const wall of ['out_wall', 'in_wall']) walls.add(colorsHere[wall])
    }
    return { colors: [...colors], material: glass.material as Material, walls: [...walls].sort() }
  }
  const before = glassWith(null), after = glassWith(RED)
  assert.deepEqual([before.walls, after.walls], [['#f4f5f2', '#fff5e0'], [TINTS[RED].color]], 'i muri della finestra non hanno cambiato tinta')
  assert.deepEqual(after.colors, before.colors)
  assert.ok(after.material.opacity < 0.5, `il vetro copre per ${after.material.opacity}`)
  // dalla fase 4 si dipingono anche gli arredi: fra le loro parti da dipingere un vetro non c'è
  let seen = 0
  for (const id of [...SALES, ...BACK]) for (const { glass } of [modelOf(id).near, modelOf(id).far]) if (glass) {
    seen++
    const zones = new Set(Array.from({ length: glass.data.length / 4 }, (_, i) => modelOf(id).zones[glass.data[i * 4]].name))
    for (const name of zones) assert.ok(!getFurniture(id).paintable.includes(name), `${id}: ${name} è un vetro, e si dipinge`)
  }
  assert.ok(seen >= 2, 'i frigoriferi hanno i vetri')
})
