// Le regole di docs/CATALOGO.md, e le due del capitolo 5 sui prezzi, guardate nel catalogo che legge il gioco. I numeri sono riscritti a mano.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { CHECKS, run } from '../../scripts/rules/catalog/checks'
import { anyRows, codes, FILE_NAMES, type FileName } from '../../scripts/rules/catalog/csv'
import { show } from '../../scripts/rules/catalog/problems'
import { View } from '../../scripts/rules/catalog/view'
import {
  DEPARTMENTS, fits, FURNITURE, getDepartment, getFurniture, getProduct, getStructure, PRODUCTS, ROLES, SHAPES, STRUCTURE, SUPPLIES, TREE_NODES,
} from '../../src/catalog'
import type { FurnitureModel, ProductModel } from '../../src/shared/catalog'
import { REAL } from './broken'

const codesOf = (models: readonly FurnitureModel[]): string[] => models.map(({ code }) => code).sort()
const coded = (code: string): FurnitureModel => FURNITURE.find((model) => model.code === code) ?? assert.fail(`il ${code} non c’è`)
/** Ciò che trova, sul catalogo vero, il controllo che comincia con queste parole. */
const foundBy = (start: string): string[] => {
  const check = CHECKS.find(({ says }) => says.startsWith(start)) ?? assert.fail(`nessun controllo comincia con «${start}»`)
  return (run(check, new View(REAL.files, REAL.paint, REAL.documents)) ?? assert.fail('saltato')).map(show)
}

test('CA-02: gli id già usati ci sono ancora tutti, e i diciotto codici vuoti della guida restano vuoti', () => {
  const known = JSON.parse(readFileSync(path.join(import.meta.dirname, 'ids.json'), 'utf8')) as Record<FileName, string>
  for (const file of FILE_NAMES) {
    const before = known[file].split(' '), now = anyRows(REAL.files, file).map(({ id }) => id)
    assert.deepEqual(before.filter((id) => !now.includes(id)), [], `${file}.csv: questi id stanno già nelle partite salvate, non si cambiano e non si tolgono`)
    assert.deepEqual(now.filter((id) => !before.includes(id)), [], `${file}.csv: id nuovi, da aggiungere in fondo a tests/catalog/ids.json`)
  }
  const empty = ['055', '056', '057', '058', '059', '060', '073', '074', '083', '084', '087', '160', '161', '181', '183', '184', '185', '186']
  assert.deepEqual(codesOf(FURNITURE), codes('001-284').filter((code) => !empty.includes(code)))
})

test('CA-04: di ogni numero si sa da dove viene, e di ciò che ha chiesto Manuel si sa quando', () => {
  const rows = FILE_NAMES.flatMap((file) => anyRows(REAL.files, file))
  assert.deepEqual([...new Set(rows.map(({ fonte }) => fonte))].sort(), ['guida', 'manuel', 'misto', 'proposta'])
  const asked = rows.filter(({ fonte }) => fonte === 'manuel')
  assert.deepEqual(asked.map(({ id }) => id), [
    'beer', 'red-wine', 'white-wine', 'sparkling-wine', 'paper-bags', 'structure-wall-with-window', 'structure-wall-with-large-window',
    'structure-window', 'structure-door', 'structure-partition', 'structure-low-wall', 'structure-glass-partition', 'structure-partition-with-window',
    'structure-interior-door', 'structure-interior-double-door',
  ])
  for (const { id, note } of asked) assert.match(note, /^Chiesto da Manuel il \d+ \w+ 20\d\d \(decisione \d+\)\./, id)
})

test('CA-05: ciò che sta nel lotto di partenza è della fase 1 anche se si compra solo più avanti, e niente si appoggia a ciò che arriva dopo', () => {
  for (const piece of [getStructure('structure-partition'), getStructure('structure-interior-door'), coded('260'), coded('272')]) {
    assert.equal(piece.phase, 1, piece.id)
    assert.notEqual(piece.node, 'start', piece.id)
  }
  const phases = new Map([...DEPARTMENTS, ...SHAPES].map(({ id, phase }) => [id, phase]))
  for (const { id, phase, department, shape } of [...PRODUCTS, ...SUPPLIES]) for (const other of [department, shape]) {
    if (other !== null) assert.ok(phases.get(other)! <= phase, `${id} è della fase ${phase}, ${other} dopo`)
  }
})

test('CA-07: larghezza e profondità in caselle, guardando il fronte; l’altezza è quella dell’oggetto, non da terra', () => {
  const sizeOf = (code: string) => { const { width, depth, height } = coded(code); return [width, depth, height] }
  assert.deepEqual(sizeOf('001'), [1, 1, 2000])
  assert.deepEqual(sizeOf('017'), [2, 1, 2000])
  assert.deepEqual(sizeOf('110'), [4, 1, 1200])
  assert.deepEqual(sizeOf('260'), [3, 5, 0])
  assert.deepEqual(sizeOf('207'), [2, 1, 500], 'il cartello sospeso è alto mezzo metro, anche se sta sul soffitto')
  for (const { code, width, depth, height, stands } of FURNITURE) {
    // chi sta sulla parete non occupa caselle: è largo tanti bordi, e profondo zero
    assert.ok(Number.isInteger(width) && width >= 1 && Number.isInteger(depth) && (stands === 'wall' ? depth === 0 : depth >= 1), `${code}: ${width} × ${depth}`)
    assert.ok(Number.isInteger(height) && height >= 0 && height < 10_000, `${code}: ${height} millimetri`)
  }
})

test('CA-08: quanti arredi stanno in ognuno degli otto modi', () => {
  const wanted = {
    floor: [176, '001 017 108'], wall: [27, '167 206 218'], ceiling: [17, '165 207 245'], onTop: [7, '145 195 257'], flat: [3, '209 230 231'],
    passage: [5, '168 169 228'], outdoor: [18, '177 259 276 282'], yard: [13, '260 266 272'],
  } as const
  for (const [stands, [count, examples]] of Object.entries(wanted)) {
    const found = codesOf(FURNITURE.filter((model) => model.stands === stands))
    assert.equal(found.length, count, stands)
    for (const code of examples.split(' ')) assert.ok(found.includes(code), `${code} non sta «${stands}»`)
  }
  assert.equal(FURNITURE.length, 266)
})

test('CA-10: chi espone merce ha un lato per i clienti e uno per la squadra, e così ogni cassa; chi sta in deposito solo quello per la squadra', () => {
  for (const { code, keeps, category, customers, staff } of FURNITURE) {
    if (keeps === null) continue
    assert.notEqual(staff, 'none', code)
    assert.equal(customers === 'none', category === 'stockroom', code)
  }
  assert.deepEqual([coded('001').customers, coded('001').staff], ['front', 'front'])
  assert.deepEqual([coded('108').customers, coded('108').staff], ['front', 'back'])
})

test('CA-11: quanti prodotti diversi e quanto spazio per ognuno; chi ha due lati ha i ripiani metà davanti e metà dietro', () => {
  const shelvesOf = (code: string) => [coded(code).shelves, coded(code).space]
  assert.deepEqual(shelvesOf('001'), [1, 30_00])
  assert.deepEqual(shelvesOf('002'), [1, 80_00])
  assert.deepEqual(shelvesOf('017'), [10, 10_00])
  assert.deepEqual(shelvesOf('118'), [2, 100_00])
  assert.deepEqual([shelvesOf('108'), shelvesOf('113')], [[1, 50_00], [4, 50_00]], 'alle casse, solo per le buste')
  for (const { code, keeps, shelves, space, customers } of FURNITURE) {
    assert.equal(shelves > 0, keeps !== null, code)
    assert.equal(space > 0, keeps !== null, code)
    if (customers === 'both') assert.equal(shelves % 2, 0, `${code}: ${shelves} ripiani su due lati`)
  }
})

test('CA-14: 79 arredi sono pronti appena pagati, gli altri chiedono da 5 a 240 minuti', () => {
  const minutes = FURNITURE.map(({ buildMinutes }) => buildMinutes), work = minutes.filter((n) => n > 0)
  assert.equal(minutes.length - work.length, 79)
  assert.deepEqual([Math.min(...work), Math.max(...work)], [5, 240])
})

test('CA-15: i clienti aspettano una persona solo alle casse 108–111 e al 114, e ognuna dice di quale ruolo è', () => {
  const staffed = FURNITURE.filter(({ needsStaff }) => needsStaff)
  assert.deepEqual(codesOf(staffed), ['108', '109', '110', '111', '114'])
  for (const { code, stationOf } of staffed) assert.ok(ROLES.some(({ id }) => id === stationOf), code)
})

test('CA-16: i prezzi scritti nella guida valgono così come sono, gli altri crescono con la capienza, e nessun arredo perde su tutto', () => {
  const guide = {
    '001': 150, '002': 380, '005': 350, '016': 1000, '017': 1250, '027': 1000, '037': 280, '108': 600, '196': 65,        // pagine 8, 19, 23, 58
    '259': 350, '260': 500, '271': 150, '276': 600, '277': 1200,                                                         // pagina 60
  }
  for (const [code, euros] of Object.entries(guide)) assert.equal(coded(code).price, euros * 100, code)
  assert.deepEqual(foundBy('Nella stessa serie, più capienza vuol dire prezzo più alto'), [])
  assert.deepEqual(foundBy('Nessun arredo perde su tutto'), [])
})

test('SO-64: i prezzi restano nelle fasce della guida', () => {
  const ranges: [from: number, to: number, codes: string][] = [
    [150, 1_500, '001-015,118-121,123,124'], [800, 6_000, '016-026,052-054'], [1_000, 8_000, '027-033'], [600, 4_500, '108-111'], [5_000, 15_000, '112,113'],
    [2_000, 25_000, '122,125,126,133,134'], [30_000, 80_000, '135'],
  ]
  for (const [from, to, some] of ranges) for (const code of codes(some)) {
    assert.ok(coded(code).price >= from * 100 && coded(code).price <= to * 100, `${code}: ${coded(code).price / 100} €, la fascia va da ${from} a ${to}`)
  }
  const lift = getStructure('structure-elevator'), perFloor = lift.data.pricePerFloor!
  for (const id of ['structure-escalator', 'structure-double-escalator']) assert.ok(getStructure(id).price >= 25_000_00 && getStructure(id).price <= 60_000_00, id)
  // un ascensore serve da due a cinque piani
  assert.ok(lift.price >= 40_000_00 && lift.price + 3 * perFloor <= 100_000_00)
})

test('CA-22: un collo occupa al massimo 30 di spazio, e gli ingombranti viaggiano uno per collo', () => {
  for (const { id, carried, size, crate } of PRODUCTS) {
    if (carried === 'bulky') assert.equal(crate, 1, id)
    else assert.ok(crate >= 1 && size * crate <= 30_00, `${id}: ${crate} × ${size / 100}`)
  }
  for (const { id, size, crate } of SUPPLIES) assert.ok(crate >= 1 && size * crate <= 30_00, `${id}: ${crate} × ${size / 100}`)
  assert.equal(coded('001').space, 30_00)
  assert.equal(PRODUCTS.filter(({ carried }) => carried === 'bulky').length, 18)
})

const margin = ({ price, cost }: ProductModel): number => (100 * (price - cost)) / price

test('CA-24: pagata la merce resta fra il 30% e il 60%, tranne tre prodotti della guida', () => {
  const outside = PRODUCTS.filter((product) => margin(product) < 30 || margin(product) > 60).map((product) => [product.id, margin(product).toFixed(1)])
  assert.deepEqual(outside, [['fresh-milk', '62.5'], ['spaghetti', '28.6'], ['tomatoes', '78.3']])
})

test('SO-12: in media ogni reparto lascia il margine e il prezzo voluti, contando di più i prodotti più richiesti', () => {
  const goals: Record<string, [margin: number, euros: number]> = {
    'Dispensa': [47, 2.5], 'Conserve e salse': [50, 1.9], 'Colazione': [49, 4], 'Snack e dolci': [53, 2.1], 'Bevande': [51, 1.6], 'Banco frigo': [50, 2.3],
    'Frutta': [50, 2.2], 'Verdura': [55, 2], 'Surgelati': [45, 4.8], 'Forno e dolci': [60, 2.6], 'Gastronomia': [41, 5], 'Carne e pesce': [42, 8.5],
    'Pulizia della casa': [52, 3.8], 'Cura personale': [52, 3.4], 'Animali': [48, 7.4], 'Cucina e tavola': [57, 13.5], 'Cartoleria e libri': [57, 6.7],
    'Giocattoli': [50, 23.5], 'Moda': [58, 29.5], 'Elettronica': [40, 290], 'Elettrodomestici': [40, 240], 'Arredamento': [48, 230],
    'Sport e tempo libero': [48, 65], 'Bricolage e giardino': [50, 18],
  }
  const weight = { high: 3, medium: 2, low: 1 }                                                                          // CL-45
  assert.equal(Object.keys(goals).length, DEPARTMENTS.length)
  for (const { id, name } of DEPARTMENTS) {
    const some = PRODUCTS.filter(({ department, variant }) => department === id && !variant), total = (of: (product: ProductModel) => number) => some.reduce((sum, product) => sum + weight[product.demand] * of(product), 0)
    const [wantedMargin, wantedEuros] = goals[name.it], earned = total(({ price }) => price), kept = (100 * (earned - total(({ cost }) => cost))) / earned, average = earned / total(() => 1) / 100
    assert.ok(Math.abs(kept - wantedMargin) <= 5, `${name.it}: resta il ${kept.toFixed(1)}%, l’obiettivo è il ${wantedMargin}%`)
    assert.ok(Math.abs(average - wantedEuros) <= 0.2 * wantedEuros, `${name.it}: un pezzo costa in media ${average.toFixed(2)} €, l’obiettivo è ${wantedEuros} €`)
  }
})

test('CA-28: ogni prodotto dice quanto è richiesto; chi si sostituisce a vicenda ha lo stesso valore, che è l’id di uno di loro', () => {
  const groups = Map.groupBy(PRODUCTS.filter(({ data }) => data.similar !== undefined), ({ data }) => data.similar!)
  for (const [group, some] of groups) assert.ok(some.length > 1 && some.some(({ id }) => id === group), `${group}: ${some.map(({ id }) => id).join(', ')}`)
  // la guida: al posto del latte fresco si prende un altro latte
  assert.ok(groups.get('fresh-milk')!.some(({ id }) => id !== 'fresh-milk'))
  assert.deepEqual([...new Set(PRODUCTS.map(({ demand }) => demand))].sort(), ['high', 'low', 'medium'])
  assert.equal(getProduct('chewing-gum').data.impulse, true)
})

test('CA-29: 24 reparti nelle quattro tappe della guida, con dieci prodotti ciascuno e quattro in più nelle bevande', () => {
  const stages = {
    1: 'Dispensa, Conserve e salse, Colazione, Snack e dolci, Bevande',
    2: 'Frutta, Verdura, Banco frigo, Surgelati, Pulizia della casa, Cura personale, Animali',
    3: 'Forno e dolci, Gastronomia, Carne e pesce, Cartoleria e libri, Giocattoli, Moda, Cucina e tavola',
    4: 'Elettronica, Elettrodomestici, Arredamento, Sport e tempo libero, Bricolage e giardino',
  }
  for (const [stage, names] of Object.entries(stages)) {
    assert.deepEqual(DEPARTMENTS.filter((department) => department.stage === Number(stage)).map(({ name }) => name.it).sort(), names.split(', ').sort(), `tappa ${stage}`)
  }
  for (const { id, name, suggested } of DEPARTMENTS) {
    const basic = PRODUCTS.filter(({ department, variant }) => department === id && !variant)
    assert.equal(basic.length, name.it === 'Bevande' ? 14 : 10, name.it)
    for (const product of basic) assert.ok(suggested.some((model) => fits(getFurniture(model), product)), `${product.id} non sta in nessun arredo consigliato per ${name.it}`)
  }
  for (const id of ['beer', 'red-wine', 'white-wine', 'sparkling-wine']) assert.equal(getProduct(id).department, 'dept-drinks')
  assert.deepEqual(getDepartment('dept-deli').suggested.map((id) => getFurniture(id).code).sort(), ['052', '053', '054'])
})

test('CA-42: un materiale non ha niente di ciò che serve a vendere, e chi scorre i prodotti non lo trova', () => {
  assert.deepEqual(SUPPLIES.map(({ id }) => id), ['paper-bags'])
  for (const supply of SUPPLIES) {
    assert.equal(supply.department, null)
    for (const word of ['price', 'demand', 'carried', 'variant', 'stage', 'data']) assert.ok(!(word in supply), `${supply.id} ha «${word}»`)
    assert.ok(!PRODUCTS.some(({ id, shape }) => id === supply.id || shape === supply.shape), supply.id)
  }
})

test('i conti di tutto il catalogo: 266 arredi, 289 prodotti con 45 varianti, un materiale, 92 forme, 11 ruoli, 152 nodi, 36 voci di struttura', () => {
  assert.deepEqual([FURNITURE, PRODUCTS, SUPPLIES, SHAPES, ROLES, TREE_NODES, STRUCTURE].map((entries) => entries.length), [266, 289, 1, 92, 11, 152, 36])
  assert.equal(PRODUCTS.filter(({ variant }) => variant).length, 45)
})
