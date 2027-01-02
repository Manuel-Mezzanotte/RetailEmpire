// `npm run models:show` prepara una scena giusta? Qui Blender non si accende: si rifanno i conti della sua telecamera, come sono in
// art/preview.py, su ogni vertice di ogni modello che c'è.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { readGlb, type Model } from '../../scripts/models/glb'
import { choices, chosen, sceneOf, type Placed, type Scene, type View } from '../../scripts/models/scene'
import type { ModelIndex } from '../../src/shared/models'
import wardrobe from '../../src/shared/wardrobe.json'

const index = JSON.parse(readFileSync(path.join(ROOT, 'public/models/index.json'), 'utf8')) as ModelIndex
const open = (choice: string): Model => readGlb(readFileSync(path.join(ROOT, `public/models/${choice.startsWith('building') ? 'building' : choice.replace(' ', '/')}.glb`)))
const all = ({ things, people, walls }: Scene): readonly Placed[] => [...things, ...people, ...walls]
const turned = (x: number, y: number, degrees: number): [number, number] => {
  const angle = degrees * Math.PI / 180
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
}

/** I vertici di una copia al loro posto nella scena, con le ante girate se è aperta. Le misure sono in metri, con la z verso l'alto. */
function vertices(model: Model, copy: Placed): [number, number, number][] {
  const lod = (copy.lod ?? 'near') as string, wear = Object.keys((copy.wear ?? {}) as object)
  const names = copy.piece ? [`${copy.piece as string}_${lod}`] : copy.wear ? wear.map((piece) => `${piece}_${lod}`) : [lod]
  return names.flatMap((name) => {
    const { position, data } = model.shapes.get(name) as NonNullable<ReturnType<Model['shapes']['get']>>
    return Array.from({ length: position.length / 3 }, (_, i): [number, number, number] => {
      let x = position[i * 3], y = -position[i * 3 + 2]
      const leaf = model.points.find((point) => point.name === `pivot_${Math.round(data[i * 4 + 1])}`)
      if (copy.open && leaf) {
        const [px, py] = [leaf.at[0], -leaf.at[2]], [dx, dy] = turned(x - px, y - py, leaf.data.amount as number)
        x = px + dx; y = py + dy
      }
      const [tx, ty] = turned(x, y, copy.turn)
      return [tx + copy.at[0], ty + copy.at[1], position[i * 3 + 1] + ((copy.up ?? 0) as number)]
    })
  })
}
/** Quanto un vertice è lontano dal centro dell'immagine: 1 è il bordo. La telecamera ha 30 gradi, su 2160 punti. */
function away([x, y, z]: [number, number, number], { target, distance, size }: View, tilt: number): number {
  const t = tilt * Math.PI / 180, [dx, dy, dz] = [x - target[0], y - target[1], z - target[2]]
  const deep = distance - (dz * Math.cos(t) - dy * Math.sin(t)), points = 1080 / Math.tan(Math.PI / 12) / deep
  return Math.max(Math.abs(dx) * points / (size[0] / 2), Math.abs(dy * Math.cos(t) + dz * Math.sin(t)) * points / (size[1] / 2))
}

for (const choice of choices(index)) test(`guardare ${choice}: i quattro lati e, giocando, la forma da lontano, senza toccarsi né uscire dall’immagine`, () => {
  const model = open(choice), scene = sceneOf(choice, model), copies = all(scene)
  const doors = model.points.some(({ name }) => name.startsWith('pivot_'))
  assert.deepEqual(copies.map(({ turn }) => turn), [25, 115, 205, 295, 25, 25, ...(doors ? [25] : [])])
  assert.equal(copies.filter((copy) => copy.open).length, doors ? 1 : 0, 'le ante aperte')
  assert.equal(copies.at(-1)?.lod, 'far')
  assert.equal(scene.views[0].size[0], 2000, 'quanti punti è larga l’immagine dei lati')
  for (const view of scene.views) {
    const row = copies.filter(({ at }) => at[1] === view.target[1]).map((copy) => vertices(model, copy))
    assert.equal(row.length, view.name === 'sides' ? 4 : doors ? 3 : 2)
    row.forEach((copy, i) => {
      const left = Math.min(...copy.map(([x]) => x)), before = i ? Math.max(...row[i - 1].map(([x]) => x)) : -Infinity
      assert.ok(left > before, `la copia ${i + 1} tocca quella prima`)
      for (const tilt of view.name === 'sides' ? [60] : [48, 42]) assert.ok(copy.every((vertex) => away(vertex, view, tilt) <= 1), `${view.name}: la copia ${i + 1} esce dall’immagine`)
    })
  }
})

test('guardare un arredo appeso: si alza da terra, e uno che poggia no', () => {
  const lowest = (choice: string): number[] => all(sceneOf(choice, open(choice))).map((copy) => Math.min(...vertices(open(choice), copy).map(([, , z]) => z)))
  assert.ok(lowest('furniture 116').every((z) => Math.abs(z) < 0.06), 'il segnale della cassa sta tutto sopra il pavimento')
  assert.ok(all(sceneOf('furniture 001', open('furniture 001'))).every(({ up }) => up === undefined))
})

test('guardare un modello: basta l’ultima parola, e un nome che non c’è non apre niente', () => {
  assert.equal(chosen(index, ['shelf', '001']), 'furniture 001')
  assert.equal(chosen(index, ['017']), 'furniture 017')
  assert.equal(chosen(index, ['building', 'door']), 'building door')
  assert.equal(chosen(index, ['people', 'hair_quiff']), 'people')
  for (const words of [[], ['furniture'], ['building'], ['999']]) assert.equal(chosen(index, words), undefined)
})

test('guardare le persone: si vede il proprietario con i suoi vestiti, o con il pezzo chiesto per nome', () => {
  const model = open('people'), wear = (...words: string[]) => Object.keys(all(sceneOf('people', model, words))[0].wear as object).sort()
  // gli stessi pezzi del guardaroba, e nient'altro: cappello, occhiali e busta non li ha chiunque
  const his = wardrobe.items.filter(({ id }) => wardrobe.outfits['owner-1'].includes(id)).map(({ shape }) => shape)
  assert.deepEqual(wear('people'), ['body', ...his.filter((shape) => shape.includes('_'))].sort())
  assert.deepEqual(wear('people', 'hair_bun'), ['body', 'hair_bun', 'pants_jeans', 'shoes_low', 'top_hoodie'])
  assert.deepEqual(wear('people', 'hat_cap', 'bag'), ['bag', 'body', 'hair_quiff', 'hat_cap', 'pants_jeans', 'shoes_low', 'top_hoodie'])
})
