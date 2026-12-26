// L'insegna (docs/progetto/9-aspetto.md, AS-43 e AS-46; docs/tecnica/modelli.md, 3, M28). I caratteri, i simboli e i colori sono
// riscritti a mano dai documenti: se qualcuno ne toglie uno, una prova deve fermarsi.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { bounds, readGlb, type Model, type Shape } from '../../scripts/models/glb'
import { backs } from '../../scripts/models/rules'
import { checkSign, LETTERS, pieceOf } from '../../scripts/models/sign'
import symbols from '../../src/shared/symbols/shop.json'

const file = readFileSync(path.join(ROOT, 'public/models/sign.glb'))
const TWELVE = ['basket', 'cart', 'apple', 'carrot', 'bread', 'bottle', 'leaf', 'sun', 'star', 'house', 'crown', 'check']
const shapeOf = (model: Model, name: string): Shape => model.shapes.get(name) ?? assert.fail(`manca ${name}`)
/** Le frasi di M28 dopo aver rovinato l'insegna in un modo solo. */
function after(spoil: (model: Model) => void): string[] {
  const model = readGlb(file)
  spoil(model)
  return checkSign(model).map(({ rule, text }) => `${rule} ${text}`)
}
const move = (shape: Shape, axis: number, by: number) => { for (let i = axis; i < shape.position.length; i += 3) shape.position[i] += by }

test('M28: con le lettere di oggi si scrive ogni nome che il gioco accetta', () => {
  assert.deepEqual(after(() => {}), [])
  const all = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿß\'&.-'
  assert.equal(all.length, 125)                                                                                                    // 124 da disegnare, e lo spazio
  assert.deepEqual([...LETTERS].sort(), [...all].sort())
})

test('M28: se una lettera, un accento o un simbolo manca, il controllo dice quale', () => {
  assert.deepEqual(after((model) => { model.shapes.delete('char_0051') }), ['M28 manca «Q»: né una forma sua, né una lettera con il suo accento'])
  assert.equal(after((model) => { model.shapes.delete('accent_0303_high') }).length, 6)                                          // la tilde: Ã Ñ Õ ã ñ õ
  assert.equal(after((model) => { model.shapes.delete('char_0131') }).length, 4)                                                // la «i» senza puntino: ì í î ï
  assert.deepEqual(after((model) => { model.points.splice(model.points.findIndex(({ name }) => name === pieceOf('ù')), 1) }), ['M28 di «ù» non si sa quanto è larga', 'M28 manca «ù»: né una forma sua, né una lettera con il suo accento'])
  assert.deepEqual(after((model) => { model.notes.delete(pieceOf('Q')) }), ['M28 di «Q» non si sa quanto è larga'])
  for (const wide of [0, 2]) assert.deepEqual(after((model) => { model.notes.set(pieceOf('Q'), { wide }) }), ['M28 di «Q» non si sa quanto è larga'])
  assert.deepEqual(after((model) => { model.shapes.delete('symbol_sun') }), ['M28 manca il simbolo sun'])
  assert.deepEqual(after((model) => { model.shapes.delete('badge') }), ['M28 manca il tondo, la targhetta «Aperto» o il suo riquadro'])
})

test('M28: i pezzi stanno dove il gioco li cerca', () => {
  assert.deepEqual(after((model) => { move(shapeOf(model, 'symbol_leaf'), 2, 0.01) }), ['M28 symbol_leaf non comincia dove si appoggia, ma più avanti'])
  assert.deepEqual(after((model) => { move(shapeOf(model, 'symbol_leaf'), 0, 0.2) }), ['M28 symbol_leaf esce dal suo quadrato'])
  assert.deepEqual(after((model) => { move(shapeOf(model, pieceOf('H')), 1, 0.01) }), ['M28 una maiuscola non è alta 1, dalla riga in su'])
  assert.deepEqual(after((model) => { shapeOf(model, 'panel_small').position[0] = 0.1 }).at(-1), 'M28 il pannello ha dei punti in mezzo: allargandolo si stirerebbe')
  assert.deepEqual(after((model) => { model.notes.set('panel_small', { wide: 2 }) }), ['M28 il pannello non è largo quanto dice'])
})

test('M21: una lettera è chiusa da ogni parte, tranne dietro dove tocca il pannello', () => {
  const letter = shapeOf(readGlb(file), pieceOf('R'))
  assert.ok(backs(letter) > 0.1)
  assert.equal(backs(letter, true), 0)
  // senza il davanti si vedrebbe dentro
  const kept: number[] = []
  for (let t = 0; t < letter.glass.length; t++) if (letter.normal[letter.index[t * 3] * 3 + 2] < 0.9) kept.push(...letter.index.subarray(t * 3, t * 3 + 3))
  assert.ok(backs({ ...letter, index: Uint32Array.from(kept), glass: new Uint8Array(kept.length / 3) }, true) > 0.1)
})

test('AS-43: pannello bianco, striscia sotto nel secondo colore, simbolo bianco in un tondo del primo; simbolo e nome sono in rilievo', () => {
  const model = readGlb(file), start = Object.fromEntries(model.zones.map((zone) => [zone.name, zone.start]))
  assert.deepEqual([start.panel, start.strip, start.disc, start.symbol, start.letters], ['#f7f7f2', 'second', 'main', '#f7f7f2', '#103536'])
  const panel = shapeOf(model, 'panel_small'), strip = model.zones.findIndex(({ name }) => name === 'strip'), heights: number[] = []
  for (let i = 0; i < panel.position.length / 3; i++) if (panel.data[i * 4] === strip) heights.push(panel.position[i * 3 + 1])
  assert.ok(Math.max(...heights) < 0.2 && Math.min(...heights) > 0)                                                              // il pannello è alto 80 centimetri
  for (const name of [pieceOf('A'), 'symbol_basket', 'disc']) assert.ok(bounds(shapeOf(model, name)).high[2] >= 0.025, name)
})

test('AS-46: i dodici simboli, nell’ordine in cui si scelgono, sono oggetti con uno spessore e un bordo smussato', () => {
  assert.deepEqual(Object.keys(symbols), TWELVE)
  const model = readGlb(file)
  assert.deepEqual([...model.shapes.keys()].filter((name) => name.startsWith('symbol_')).map((name) => name.slice(7)).sort(), [...TWELVE].sort())
  for (const name of TWELVE) {
    const shape = shapeOf(model, `symbol_${name}`), { low, high } = bounds(shape)
    assert.ok(high[2] - low[2] > 0.09 && Math.max(high[0] - low[0], high[1] - low[1]) > 0.75, name)
    // il davanti è più stretto del dietro: è lo smusso, che prende la luce
    const front = Math.max(...Array.from({ length: shape.position.length / 3 }, (_, i) => (shape.position[i * 3 + 2] > high[2] - 0.001 ? shape.position[i * 3] : -1)))
    assert.ok(front < high[0] - 0.01, name)
  }
})
