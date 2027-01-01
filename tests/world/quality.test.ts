// Le tre qualità e le scritte delle etichette, con i numeri riscritti a mano da docs/tecnica/negozio-3d.md, 4.3 e 8.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BUILT_PHASE, PRODUCTS, SUPPLIES } from '../../src/catalog'
import { NORMAL_DISTANCE } from '../../src/world/camera'
import type { Area } from '../../src/world/grid'
import type { Label } from '../../src/world/labels'
import { inkOn, planLabel } from '../../src/world/labels'
import { Light } from '../../src/world/light'
import { colorsOf } from '../../src/world/product-colors'
import type { Level } from '../../src/world/quality'
import { LEVELS, densityFor, seesNear } from '../../src/world/quality'

const about = (value: number): number => Math.round(value * 1000) / 1000

test('negozio-3d, 8: si disegnano al massimo i punti della qualità, e mai più di quelli che ha lo schermo', () => {
  const { high, medium, low } = LEVELS
  // uno schermo Retina, a 1280 × 720
  assert.deepEqual([high, medium, low].map((level) => densityFor(level, 2, 1280, 720)), [2, 1.5, 1])
  // uno schermo normale: niente punti in più, perché non si vedrebbero
  assert.deepEqual([high, medium, low].map((level) => densityFor(level, 1, 1280, 720)), [1, 1, 1])
  // una finestra grande su un Retina: 8,3 milioni di punti in Alta, 4,7 in Media, 2,1 in Bassa
  assert.deepEqual([high, medium, low].map((level) => Math.round((densityFor(level, 2, 2560, 1440) ** 2 * 2560 * 1440) / 100_000)), [83, 47, 21])
})

test('negozio-3d, 8: i modelli da vicino si vedono fino a 34, 24 e 14 metri, e si rivedono solo dopo il 10% in meno', () => {
  for (const [level, metres] of [[LEVELS.high, 34], [LEVELS.medium, 24], [LEVELS.low, 14]] as const) {
    assert.deepEqual([metres - 0.1, metres + 0.1].map((distance) => seesNear(level, distance, true)), [true, false])
    assert.deepEqual([metres * 0.9 - 0.1, metres * 0.9 + 0.1, metres - 0.1].map((distance) => seesNear(level, distance, false)), [true, false, false])
  }
})

test('negozio-3d, 8: le ombre si rifanno a ogni fotogramma in Alta, solo quando serve in Media, mai in Bassa', () => {
  const lot: Area = { minX: 48, maxX: 72, minZ: 66, maxZ: 84 }
  const wants = (level: Level): boolean[] => {
    const light = new Light(level), first = light.wantsShadow(), still = light.wantsShadow()
    // comprato un lotto, il sole ne copre di più
    light.cover({ ...lot, maxX: 96 })
    return [first, still, light.wantsShadow()]
  }
  assert.deepEqual([LEVELS.high, LEVELS.medium, LEVELS.low].map(wants), [[true, true, true], [true, false, true], [false, false, false]])
})

test('negozio-3d, 6.1: la distanza normale è 28 metri', () => assert.equal(NORMAL_DISTANCE, 28))

/** Il contrasto fra due colori, come lo misurano i siti accessibili (WCAG 2). */
function contrast(...colors: readonly [string, string]): number {
  const [low, high] = colors.map((color) => {
    const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }).sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}
test('negozio-3d, 4.3: su ogni etichetta il nome è bianco o scuro, quello che si legge meglio, con un contrasto di almeno 4,5 (AS-21)', () => {
  assert.deepEqual([inkOn('#ffffff'), inkOn('#000000')], ['#103536', '#ffffff'])
  for (const { id, phase } of [...PRODUCTS, ...SUPPLIES]) {
    if (phase > BUILT_PHASE) continue
    const { main } = colorsOf(id), ink = inkOn(main), other = ink === '#ffffff' ? '#103536' : '#ffffff'
    assert.ok(contrast(main, ink) >= contrast(main, other), `${id}: su ${main} si legge meglio ${other}`)
    assert.ok(contrast(main, ink) >= 4.5, `${id}: ${ink} su ${main} ha un contrasto di ${about(contrast(main, ink))}`)
  }
})

test('negozio-3d, 4.3: un nome lungo va a capo, e su una confezione strettissima va in verticale', () => {
  const planned = (more: Partial<Label>) => planLabel({ text: 'LATTE FRESCO', main: '#ffffff', second: '#000000', symbol: '', aspect: 1, round: false, ...more }, (text) => text.length * 0.6).text
  assert.deepEqual(planned({}).lines, ['LATTE', 'FRESCO'])
  assert.deepEqual(planned({ text: 'RISO' }).lines, ['RISO'])
  // il righello: più di due volte e mezzo più alto che largo
  assert.deepEqual([1 / 2.6, 1 / 2.4, 1, 6].map((aspect) => planned({ aspect }).upright), [true, false, false, false])
  // il nome sta sempre nel suo spazio, in larghezza e in altezza
  for (const aspect of [0.17, 0.35, 0.6, 1, 1.8, 2, 6]) for (const round of [false, true]) {
    const { lines, size, width, height, upright } = planned({ aspect, round }), [along, across] = upright ? [height, width] : [width, height]
    assert.ok(Math.max(...lines.map((line) => line.length * 0.6)) * size <= along + 1e-9 && lines.length * size <= across + 1e-9, `${aspect}`)
    assert.ok(width <= aspect * (round ? 0.7 : 0.9) + 1e-9, `${aspect}: esce dalla parte che si vede`)
  }
})
