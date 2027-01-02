// I vestiti tirati a sorte addosso a chi li porta (docs/tecnica/modelli.md, 8.3). I vestiti completi li guardano le prove dei Modelli; qui si
// guarda ciò che la sorte mette insieme: quanti triangoli sono, e se fanno un'ombra piena.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { posed, worn } from '../../scripts/models/gestures'
import { readGlb, type Shape } from '../../scripts/models/glb'
import { sunThrough } from '../../scripts/models/sun'
import { roll, STREAM } from '@/shared/dice'
import { dress } from '@/shared/dress'
import { PROFILES } from '@/shared/visitors'

const people = readGlb(readFileSync(path.join(ROOT, 'public/models/people.glb')))
const shape = (name: string): Shape => people.shapes.get(name) ?? assert.fail(`manca ${name}`)
const BUILDS: Readonly<Record<string, number>> = { slim: -0.3, medium: 0, sturdy: 0.5, heavy: 1 }
type Outfit = readonly { readonly part: string; readonly shape: string }[]
/** Le forme di chi entra, una volta per ogni combinazione: i colori qui non contano. */
const outfits = new Map<string, Outfit>()
for (const profile of PROFILES) for (let group = 0; group < 400; group++) for (const member of [0, 1, 2]) {
  const its = dress({ id: 1, kind: 'customer', look: roll(91, STREAM.look, group), profile, woman: group % 2 === 0, wardrobe: 2, companions: 2 }, member).filter(({ part }) => part !== 'skin' && part !== 'face')
  outfits.set(its.map((item) => item.shape).join(), its)
}

test('M15, AS-82: chi esce a sorte sta in media nei limiti dei triangoli, e nessuno li supera di più del 6%', () => {
  assert.ok(outfits.size > 1_500, `${outfits.size} combinazioni`)
  for (const [detail, most] of [['near', 2_600], ['far', 900]] as const) {
    // cappello, occhiali e l'oggetto del profilo hanno un limite loro
    const many = [...outfits.values()].map((its) => ['body', ...its.filter(({ part }) => !['build', 'hat', 'glasses', 'gear'].includes(part)).map((item) => item.shape)].reduce((all, one) => all + shape(`${one}_${detail}`).index.length / 3, 0))
    const middle = many.reduce((sum, one) => sum + one, 0) / many.length
    assert.ok(middle <= most && Math.max(...many) <= most * 1.06, `${detail}: in media ${middle.toFixed(0)}, al massimo ${Math.max(...many)}`)
  }
})

test('M32, AS-82: il sole non passa attraverso ciò che esce a sorte, fermi, in cammino e chinati', () => {
  // ogni coppia di forme che si toccano, almeno una volta
  const seen = new Set<string>(), chosen: Outfit[] = []
  for (const its of outfits.values()) {
    const of = (part: string): string => its.find((item) => item.part === part)?.shape ?? '-', pairs = [`${of('top')} ${of('pants')}`, `${of('top')} ${of('gear')}`, `${of('pants')} ${of('shoes')}`, `${of('hair')} ${of('hat')}`]
    if (pairs.every((pair) => seen.has(pair))) continue
    for (const pair of pairs) seen.add(pair)
    chosen.push(its)
  }
  for (const gear of ['backpack', 'satchel', 'purse', 'camera']) assert.ok(chosen.some((its) => its.some((item) => item.shape === `gear_${gear}`)), gear)
  for (const its of chosen) for (const [gesture, part] of [['idle', 0.25], ['walk', 0], ['take_low', 0.5]] as const) {
    const take = people.takes.find(({ name }) => name === gesture) ?? assert.fail(gesture), pose = posed(people, take, part * take.seconds)
    const stout = BUILDS[its.find((item) => item.part === 'build')?.shape ?? 'medium'], pieces = ['body', ...its.filter((item) => item.part !== 'build').map((item) => item.shape)]
    const { part: through } = sunThrough(pieces.map((piece) => worn(people, shape(`${piece}_near`), pose, stout)), { turns: 2 })
    assert.ok(through < 0.002, `${pieces.join()}, ${gesture}: ${(through * 100).toFixed(2)} punti su 100 della sua ombra sono chiari`)
  }
})
