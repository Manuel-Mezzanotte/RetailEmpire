import assert from 'node:assert/strict'
import test from 'node:test'
import { DARK_INK, TINTS } from '@/shared/tints'
import { contrast } from '../../src/world/labels'
import type { Ink, SignPlan } from '../../src/world/shop-sign'
import { PANEL, planSign } from '../../src/world/shop-sign'

/** Archivo 600 misurato in Chromium: larghezza, quanto esce sopre e sotto la riga, in millesimi del carattere. Le maiuscole sono alte 686. */
const MEASURED: Readonly<Record<string, readonly [number, number, number]>> = {
  'Bo': [1050, 698, 12], 'Via Roma': [4386, 723, 12], 'È Già Qui': [4600, 868, 182], 'Ångström': [4900, 928, 182],
  "Mercato di Sant'Anna": [9635, 723, 12], 'Supermercato Rossi 1': [10086, 723, 173], 'WWWWWWWWWWWWWWWWWWWW': [19060, 686, 0], 'ÅgÅgÅgÅgÅgÅgÅgÅgÅgÅg': [13000, 928, 182],
}
const ink = ([wide, above, below]: readonly [number, number, number]): Ink => ({ wide: wide / 686, above: above / 686, below: below / 686 })
const names = Object.entries(MEASURED).map(([name, size]) => ({ name, ink: ink(size) }))
const long = ({ name }: SignPlan, { wide }: Ink): number => (name ? wide * name.tall * name.narrow : 0)
// le misure di AS-43 e AS-45, riscritte a mano: il tondo largo mezzo metro, la striscia che finisce a 11 cm dal basso
const DISC = 0.25, STRIP_TOP = 0.11

test('AS-45: il pannello si allarga con il nome, e non passa mai i 6 metri', () => {
  assert.equal(PANEL.widest, 6)
  const short = planSign(ink(MEASURED['Bo'])), usual = planSign(ink(MEASURED['Via Roma'])), most = planSign(ink(MEASURED['WWWWWWWWWWWWWWWWWWWW']))
  assert.ok(short.wide < usual.wide && usual.wide < most.wide)
  assert.ok(Math.abs(most.wide - 6) < 1e-9)
  for (const { name, ink: size } of names) assert.ok(planSign(size).wide <= 6 + 1e-9, name)
})

test('AS-45: con 20 caratteri le maiuscole sono ancora alte almeno 30 cm; un nome corto le ha di 42', () => {
  assert.equal(planSign(ink(MEASURED['Via Roma'])).name?.tall, 0.42)
  for (const { name, ink: size } of names) {
    const tall = planSign(size).name?.tall ?? 0
    assert.ok(tall >= 0.3 && tall <= 0.42, `«${name}» è alto ${tall}`)
  }
})

test('AS-45: un nome che non ci sta diventa un po’ più basso e un po’ più stretto: vero o no, le lettere restano larghe almeno la metà', () => {
  const of = (name: string) => planSign(ink(MEASURED[name])).name ?? { tall: 0, narrow: 0 }
  const real = of('Supermercato Rossi 1'), worst = of('WWWWWWWWWWWWWWWWWWWW')
  assert.ok(real.tall > 0.37 && real.tall < 0.42 && real.narrow > 0.9 && real.narrow < 1, JSON.stringify(real))
  assert.ok(Math.abs(worst.tall - 0.3) < 1e-9 && worst.narrow > 0.5, JSON.stringify(worst))
  assert.equal(of('Via Roma').narrow, 1)
})

test('AS-43: nome, tondo e striscia non si toccano e non escono dal pannello, con accenti e code', () => {
  for (const { name, ink: size } of names) {
    const plan = planSign(size), { disc, name: written, wide } = plan
    assert.ok(written, name)
    assert.ok(disc.x - DISC > 0.1 - wide / 2, `«${name}»: il tondo tocca il bordo`)
    assert.ok(written.x - (disc.x + DISC) > 0.1, `«${name}» tocca il tondo`)
    assert.ok(written.x + long(plan, size) < wide / 2 - 0.1, `«${name}» tocca il bordo`)
    assert.ok(written.y + written.tall * size.above < PANEL.high, `«${name}» esce sopra`)
    assert.ok(written.y - written.tall * size.below > STRIP_TOP, `«${name}» tocca la striscia`)
    // AS-20: fra il tondo, del colore principale, e la striscia, del secondario, c'è il bianco del pannello
    assert.ok(disc.y - DISC - STRIP_TOP > 0.05)
  }
})

test('SC-22: finché il nome manca c’è l’insegna con il solo simbolo, in mezzo', () => {
  assert.deepEqual(planSign({ wide: 0, above: 1, below: 0 }), { wide: 2, disc: { x: 0, y: planSign(ink(MEASURED['Bo'])).disc.y }, name: null })
})

test('AS-21: il nome sul pannello bianco si legge', () => {
  assert.ok(contrast(DARK_INK, TINTS[0].color) >= 4.5)
})
