// `npm run models:check`: applica le regole di docs/tecnica/modelli.md, 3 a tutti i .glb e ai fogli delle confezioni. Non usa Blender.
//   npm run models:check                         controlla quelli che ci sono
//   npm run models:check -- --phase 1            in più, elenca quelli che mancano ancora in quella fase
//   npm run models:check -- --phase 1 --all      e si ferma se ne manca uno
import { createHash } from 'node:crypto'
import path from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import type { ModelIndex } from '../../src/shared/models'
import type { Motion } from '../../src/shared/motions'
import motions from '../../src/shared/motions.json'
import { asked } from './asked'
import { buildingPieces, paintNames, ROOT, table, wanted, type Row } from './catalog'
import { openFolder } from './folder'
import { checkMotions } from './gestures'
import { triangles, type Model, type Vec3 } from './glb'
import { checkHems } from './hems'
import { checkFile, checkFurniture, checkHair, checkLabels, checkPair, checkShape, dressed, furnitureLimit, shapeLimit, unusedZones, type Problem } from './rules'
import { checkShade, checkSun } from './sun'
import { checkSheets, printed } from './sheets'
import { checkSign, LEANING } from './sign'
import { checkVehicles } from './vehicles'

const question = asked(process.argv.slice(2), Math.max(...['arredi', 'forme', 'prodotti'].flatMap((name) => table(name).map((row) => Number(row.fase)))))
if (typeof question === 'string') {
  console.error(question)
  process.exit(1)
}
const { phase, all } = question

const furniture = new Map(table('arredi').map((row) => [row.codice, row]))
const shapes = new Map(table('forme').map((row) => [row.id, row]))
const products = new Map(table('prodotti').map((row) => [row.id, row]))
const paints = paintNames()

/** Le tre scatole di cartone e il pacco: le loro misure non stanno in un CSV (modelli.md, 7). */
const CRATES: Record<string, Vec3> = { 'crate-small': [0.38, 0.24, 0.28], 'crate-medium': [0.44, 0.3, 0.33], 'crate-large': [0.52, 0.38, 0.38], parcel: [0.9, 0.8, 0.9],
  'crate-small--open': [0.51, 0.367, 0.427], 'crate-medium--open': [0.57, 0.455, 0.477], 'crate-large--open': [0.645, 0.561, 0.527] }     // con le falde alzate
/** I pezzi dei file che ne contengono tanti: triangoli da vicino e da lontano (tabella 3.3). */
const PIECES: [RegExp, near: number, far: number][] = [
  [/^wall-with-large-window$/, 400, 120], [/^(wall|partition|window|low-wall|glass-partition|facade)/, 200, 60], [/door$/, 200, 60], [/-leaf$/, 200, 30],
  [/^stairs$/, 1500, 200], [/^(bag|wrench|basket|cart)$/, 600, 300], [/^(escalator|double-escalator|elevator)$/, 4500, 600], [/^(char|accent|symbol)_/, 700, 700],
  [/^(panel_|disc$|badge$)/, 500, 500], [/^truck$/, 3500, 500], [/^car_/, 3000, 400],
  [/^tree_/, 900, 350], [/^house_/, 800, 180], [/^(bush|hedge)$/, 200, 90],
  [/^(basket|cart)_(few|half|full)$/, 1350, 430], [/^gear_/, 500, 180], [/^top_coat$/, 800, 240],
]
/** Quanto pesa al massimo, da scaricare, un file con tanti pezzi: in kB (tabella 3.3). `packs` sono i fogli delle confezioni. Gli altri, 200. */
const WEIGHTS: Readonly<Record<string, number>> = { people: 800, packs: 450, sign: 110, outdoor: 60, vehicles: 110 }

/** Compresso con brotli, come lo riceve il giocatore. Prima si prova in fretta: di solito basta a dire che sta sotto il limite. */
function packed(file: Buffer, limit: number): number {
  const quick = brotliCompressSync(file, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length
  return quick <= limit ? quick : brotliCompressSync(file).length
}
/** M15, il peso. */
function heavy(file: Buffer, limit: number): Problem[] {
  const size = packed(file, limit)
  return size <= limit ? [] : [{ rule: 'M15', text: `da scaricare pesa ${(size / 1024).toFixed(1)} kB, il limite è ${limit / 1024}` }]
}

/** M32 per ogni forma di un file. Alberi e case no: la loro ombra è un disegno, fatto con tutta la sagoma (negozio-3d.md, 5.1). */
function checkShades(name: string, model: Model): Problem[] {
  if (name === 'people') return checkSun(model)
  if (name === 'outdoor') return []
  return [...model.shapes].flatMap(([key, shape]) => checkShade(key, shape, { leaning: name === 'sign' && LEANING.test(key), panes: name === 'building' }))
}

function checkOne(key: string, model: Model, file: Buffer): Problem[] {
  const [where, name] = key.includes('/') ? key.split('/') : ['', key]
  const weight = (limit: number): Problem[] => heavy(file, limit)
  if (where === 'furniture') {
    const row = furniture.get(name)
    return row ? [...checkFurniture(model, row, paints), ...checkShades(name, model), ...weight(furnitureLimit(row).packed)] : [{ rule: 'M5', text: 'questo codice non è in arredi.csv' }]
  }
  if (where === 'shapes') {
    const [form, product] = name.split('--')
    const row: Row | undefined = shapes.get(form)
    const own = product ? products.get(product)?.dati.match(/misure=([\d.]+)x([\d.]+)x([\d.]+)/)?.slice(1).map(Number) : undefined
    const size = CRATES[name] ?? (row && ([row.larga_cm, row.alta_cm, row.profonda_cm].map((x) => Number(x) / 100) as unknown as Vec3))
    if (!size) return [{ rule: 'M5', text: 'questa forma non è in forme.csv' }]
    const limit = row ? shapeLimit(row) : name === 'parcel' ? { near: 400, far: 80, packed: 6 * 1024 } : { near: 180, far: 60, packed: 4 * 1024 }
    return [...checkShape(model, name, own ? [own[0] / 100, own[2] / 100, own[1] / 100] : size, limit), ...checkShades(name, model), ...weight(limit.packed)]
  }
  // i file con tanti pezzi
  const found = [...checkFile(model, name, /^[a-z0-9_-]+$/), ...unusedZones(model), ...checkLabels(model)]
  for (const piece of new Set([...model.shapes.keys()].map((n) => n.replace(/_(near|far)$/, '')))) {
    const [, near, far] = PIECES.find(([which]) => which.test(piece)) ?? [null, 650, 220]
    const [close, distant] = ['near', 'far'].map((detail) => model.shapes.get(`${piece}_${detail}`) ?? model.shapes.get(piece))
    found.push(...checkPair(model, close, distant, { near, far }, false, name === 'people' ? dressed(model, piece) : distant, name === 'sign' && LEANING.test(piece)).map(({ rule, text }) => ({ rule, text: `${piece}: ${text}` })))
  }
  for (const [key, hair] of model.shapes) {                             // ogni taglio sulla testa, da vicino e da lontano
    const body = key.startsWith('hair_') ? model.shapes.get(`body_${key.endsWith('_far') ? 'far' : 'near'}`) : undefined
    if (body) found.push(...checkHair(body, hair).map(({ rule, text }) => ({ rule, text: `${key}: ${text}` })))
  }
  if (name === 'people') for (const [key, { stout }] of model.shapes) if (!stout) found.push({ rule: 'M17', text: `${key}: manca _STOUT, di quanto si allarga in una persona robusta` })
  found.push(...checkShades(name, model))
  if (name === 'people') found.push(...checkMotions(model, motions as unknown as Record<string, Motion>), ...checkHems(model))
  if (name === 'sign') found.push(...checkSign(model))
  if (name === 'vehicles') found.push(...checkVehicles(model))
  return [...found, ...weight((WEIGHTS[name] ?? 200) * 1024)]
}

/** L'impronta e il peso in index.json sono di questo file: se no il sito non lo manda, o il gioco ne tiene uno vecchio. */
function checkPrint({ hash, bytes }: ModelIndex['packs'], file: Buffer): Problem[] {
  const found: Problem[] = []
  if (hash !== createHash('sha256').update(file).digest('hex').slice(0, 8)) found.push({ rule: 'index', text: "l'impronta in index.json è di un altro file: rifai i modelli" })
  if (bytes !== file.length) found.push({ rule: 'index', text: 'il peso in index.json è di un altro file' })
  return found
}

/** Che index.json dica ciò che c'è davvero nei file: il gioco si fida solo di lui. */
function checkIndex(index: ModelIndex, key: string, model: Model, file: Buffer): Problem[] {
  const entry = index.files[key]
  if (!entry) return [{ rule: 'index', text: 'non è in index.json' }]
  const found: Problem[] = []
  const want = (ok: boolean, text: string) => { if (!ok) found.push({ rule: 'index', text }) }
  found.push(...checkPrint(entry, file))
  want(entry.zones.join() === model.zones.map((z) => z.name).join(), 'le zone in index.json non sono quelle del file')
  if (key.includes('/')) {
    want(entry.triangles.join() === [model.shapes.get('near'), model.shapes.get('far')].map((s) => (s ? triangles(s) : 0)).join(), 'i triangoli in index.json non sono quelli del file')
    want([...entry.points].sort().join() === model.points.map((p) => p.name).sort().join(), 'i punti in index.json non sono quelli del file')
  }
  return found
}

const { models, broken, index, packs } = openFolder(path.join(ROOT, 'public/models'))
const files = [...models.keys(), ...broken.keys()].filter((key) => !key.endsWith('.json'))

let wrong = 0
const say = (key: string, problems: Problem[]) => {
  wrong += problems.length
  for (const { rule, text } of problems) console.error(`✗ ${key}  ${rule}  ${text}`)
}
for (const [key, text] of broken) say(key, [{ rule: 'file', text }])
for (const [key, { file, model }] of models) say(key, [...checkOne(key, model, file), ...(broken.has('index.json') ? [] : checkIndex(index, key, model, file))])
if (packs) {
  say('packs.json', [...heavy(packs.file, WEIGHTS.packs * 1024), ...(broken.has('index.json') ? [] : checkPrint(index.packs, packs.file))])
  for (const [product, problems] of checkSheets(packs.sheets, (shape) => models.get(`shapes/${shape}`)?.model)) say(`packs.json: ${product}`, problems)
} else if (!broken.has('packs.json')) say('packs.json', [{ rule: 'file', text: 'non c’è: lo scrive npm run models -- packages' }])
for (const key of Object.keys(index.files)) if (!files.includes(key)) say(key, [{ rule: 'index', text: 'è in index.json, ma il file non c’è' }])
for (const [name, rows, column] of [['arredi', table('arredi'), 'codice'], ['forme', table('forme'), 'id'], ['prodotti', table('prodotti'), 'id']] as const) {
  const seen = rows.map((row) => row[column])
  for (const twice of new Set(seen.filter((code, i) => seen.indexOf(code) !== i))) say(`${name}.csv`, [{ rule: 'catalogo', text: `«${twice}» c'è due volte` }])
}
if (!paints) console.log('M8 non si può controllare: manca src/shared/paint-names.json')

let missing: string[] = []
if (phase !== null) {
  const inside = models.get('building')?.model.names ?? []
  missing = [...wanted(phase).filter((key) => !files.includes(key)), ...(inside.length ? buildingPieces(phase).filter((piece) => !inside.includes(`${piece}_near`)).map((piece) => `building: ${piece}`) : [])]
  const takes = new Set(models.get('people')?.model.takes.map(({ name: take }) => take))
  if (takes.size) missing.push(...Object.entries(motions as unknown as Record<string, Motion>).filter(([name, { phase: from }]) => from <= phase && !takes.has(name)).map(([name]) => `people: ${name}`))
  missing.push(...printed(phase).filter(({ id }) => !Object.hasOwn(packs?.sheets.packs ?? {}, id)).map(({ id }) => `packs.json: ${id}`))
  console.log(missing.length ? `Mancano ancora ${missing.length} modelli della fase ${phase}: ${missing.join(', ')}` : `Ci sono tutti i modelli della fase ${phase}.`)
}
console.log(wrong ? `${wrong} difetti in ${files.length} file` : `${files.length} file a posto`)
process.exit(wrong || (missing.length && all) ? 1 : 0)
