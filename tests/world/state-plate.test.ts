import assert from 'node:assert/strict'
import test from 'node:test'
import type { Mesh } from 'three'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { PLATE, StatePlate, buildPlate } from '../../src/world/state-plate'
import { diskModels } from './disk'

// le parole riscritte a mano (PA-67)
const WORDS = { it: { open: 'Aperto', closing: 'In chiusura', closed: 'Chiuso' }, en: { open: 'Open', closing: 'Closing', closed: 'Closed' } } as const
const STATES = ['open', 'closing', 'closed'] as const, LANGUAGES = ['it', 'en'] as const

const library = new Library(diskModels(), () => {})
await library.want({ sign: true })
const pack = library.sign ?? assert.fail('manca sign.glb'), zones = pack.zones.map(({ name }) => name)
const plateIn = (palette = new Palette()): StatePlate => new StatePlate(pack, palette, new Wardrobe(LEVELS.high, palette), () => 0)
const meshOf = ({ group }: StatePlate): Mesh => group.children[0] as Mesh

/** Quanto è chiaro un colore, e quanto due si staccano: la formula dei siti accessibili, riscritta qui. */
const light = (rgb: readonly number[]): number => rgb.map((byte) => { const part = byte / 255; return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4 }).reduce((sum, part, i) => sum + part * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a: readonly number[], b: readonly number[]): number => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

test('AS-49: la targhetta dice «Aperto», «In chiusura» o «Chiuso», nella lingua di chi gioca', () => {
  const plate = plateIn()
  for (const language of LANGUAGES) for (const state of STATES) {
    plate.say(state, language)
    // una forma sola, da vicino e da lontano: quella della parola di prima non c'è più
    assert.equal(plate.group.children.length, 2)
    assert.deepEqual(meshOf(plate).geometry.getAttribute('position').array, buildPlate(pack, WORDS[language][state], () => 0).at, `${language}, ${state}`)
  }
  // detta due volte non si rifà niente
  const before = meshOf(plate)
  plate.say('closed', 'en')
  assert.equal(meshOf(plate), before)
})

test('AS-49: fa luce da sola da aperto e in chiusura, ognuno con il suo colore; da chiuso è spenta', () => {
  const palette = new Palette(), plate = plateIn(palette), seen = STATES.map((state) => {
    plate.say(state, 'it')
    const read = (table: Palette['colors'], zone: string): number[] => { const at = zones.indexOf(zone) * 4; return [...(table.image.data as Uint8Array).subarray(at, at + 3)] }
    return { state, back: read(palette.colors, 'state'), ink: read(palette.colors, 'letters'), glow: read(palette.finish, 'state')[2] }
  })
  assert.equal(new Set(seen.map(({ back }) => back.join())).size, 3)
  assert.deepEqual(seen.map(({ glow }) => glow > 60), [true, true, false])
  assert.equal(seen[2].glow, 0)
  // AS-21: bianca o scura, la parola si stacca dal suo fondo almeno 4,5 a 1
  for (const { state, back, ink } of seen) {
    assert.ok(['255,255,255', '16,53,54'].includes(ink.join()), `${state}: ${ink.join()}`)
    assert.ok(contrast(back, ink) >= 4.5, `${state}: ${contrast(back, ink)}`)
  }
})

test('AS-49: ogni parola sta tutta sul fondo, in mezzo, con le maiuscole alte almeno 16 centimetri', () => {
  // il fondo del modello: 1 m per 22 cm, meno 2,8 cm di cornice per parte
  const INNER = { x: 0.5 - 0.028, y: 0.11 - 0.028 }, letters = zones.indexOf('letters')
  for (const word of [...Object.values(WORDS.it), ...Object.values(WORDS.en)]) {
    const { at, data } = buildPlate(pack, word, () => 0), box = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity }
    for (let i = 0; i < at.length / 3; i++) {
      if (data[i * 4] !== letters) continue
      box.left = Math.min(box.left, at[i * 3]); box.right = Math.max(box.right, at[i * 3])
      box.low = Math.min(box.low, at[i * 3 + 1]); box.high = Math.max(box.high, at[i * 3 + 1])
    }
    assert.ok(box.right < INNER.x - 0.02 && box.high < INNER.y - 0.004 && box.low > -INNER.y + 0.004, `«${word}» esce: ${JSON.stringify(box)}`)
    assert.ok(Math.abs(box.left + box.right) < 1e-3 && Math.abs(box.low + box.high) < 2e-3, `«${word}» non è in mezzo: ${JSON.stringify(box)}`)
    // in `sign.glb` le maiuscole sono alte 1: con la coda della «p», o il puntino della «i», la parola è alta fino a 1,32
    assert.ok(((box.high - box.low) / 1.33) * PLATE.wide >= 0.12 && (box.high - box.low) * PLATE.wide >= 0.16, `«${word}» è alta ${box.high - box.low}`)
  }
})

test('AS-49: senza `sign.glb` non c’è niente da vedere, e nessuno si ferma', () => {
  const palette = new Palette(), bare = new StatePlate(null, palette, new Wardrobe(LEVELS.high, palette), () => 0)
  bare.say('open', 'it')
  bare.stand([{ x: 0, y: 0, z: 0, turn: 0, size: 1 }])
  assert.equal(bare.group.children.length, 0)
})
