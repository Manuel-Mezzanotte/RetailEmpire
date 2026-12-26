// M28 (docs/tecnica/modelli.md, 3): con sign.glb si può scrivere ogni nome che il gioco accetta, e ogni pezzo è dove il gioco lo cerca.
import { shownOnSign } from '../../src/shared/shop-name'
import symbols from '../../src/shared/symbols/shop.json'
import { bounds, type Model, type Shape } from './glb'
import type { Problem } from './rules'

/** I pezzi che stanno sempre appoggiati a qualcosa: dietro sono aperti. */
export const LEANING = /^(disc$|(symbol|char|accent)_)/
/** Tutti i caratteri che un nome può avere (PA-19): si provano uno per uno, fino all'ultima lettera accentata d'Europa. */
export const LETTERS: readonly string[] = Array.from({ length: 0x180 }, (_, code) => String.fromCodePoint(code)).filter((letter) => shownOnSign(letter) === letter)
export const pieceOf = (letter: string): string => `char_${(letter.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`

export function checkSign(model: Model): Problem[] {
  const found: Problem[] = []
  const want = (ok: boolean, text: string) => { if (!ok) found.push({ rule: 'M28', text }) }
  const about = (name: string): Record<string, unknown> => model.notes.get(name) ?? model.points.find((point) => point.name === name)?.data ?? {}
  const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by
  const size = (shape: Shape | undefined) => shape && bounds(shape)

  for (const letter of LETTERS) {
    const name = pieceOf(letter), { wide, base, accent, at } = about(name)
    want(typeof wide === 'number' && wide > 0.1 && wide < 1.6, `di «${letter}» non si sa quanto è larga`)
    if (letter === ' ' || model.shapes.has(name)) continue
    want([base, accent].every((part) => model.shapes.has(String(part))) && Array.isArray(at) && at.length === 2, `manca «${letter}»: né una forma sua, né una lettera con il suo accento`)
  }
  for (const name of Object.keys(symbols)) want(model.shapes.has(`symbol_${name}`), `manca il simbolo ${name}`)
  for (const [name, shape] of model.shapes) {
    if (!LEANING.test(name)) continue
    const { low, high } = bounds(shape)
    want(near(low[2], 0, 0.001), `${name} non comincia dove si appoggia, ma ${low[2] < 0 ? 'più indietro' : 'più avanti'}`)
    if (name.startsWith('symbol_')) want([0, 1].every((k) => low[k] >= -0.5 && high[k] <= 0.5), `${name} esce dal suo quadrato`)
  }
  const capital = size(model.shapes.get(pieceOf('H')))
  want(!!capital && near(capital.low[1], 0, 0.002) && near(capital.high[1], 1, 0.002), 'una maiuscola non è alta 1, dalla riga in su')

  const panel = model.shapes.get('panel_small'), badge = model.points.find(({ name }) => name === 'text_1')
  want(!!panel && near(Number(about('panel_small').wide), bounds(panel).high[0] - bounds(panel).low[0], 0.001), 'il pannello non è largo quanto dice')
  // il gioco lo allarga spostando a destra e a sinistra i suoi due capi: ciò che sta in mezzo si stirerebbe
  want(!!panel && panel.position.every((x, i) => i % 3 !== 0 || Math.abs(x) > 0.25), 'il pannello ha dei punti in mezzo: allargandolo si stirerebbe')
  want(model.shapes.has('disc') && model.shapes.has('badge') && Array.isArray(badge?.data.size), 'manca il tondo, la targhetta «Aperto» o il suo riquadro')
  return found
}
