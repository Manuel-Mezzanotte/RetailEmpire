// I colori dell'interfaccia: sono quelli del capitolo 9, e le scritte si leggono. Le misure di SC-170 le guarda parts.game.ts, perché
// solo il browser sa quanto è larga la finestra.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const theme = readFileSync(path.resolve(import.meta.dirname, '../../src/ui/theme.css'), 'utf8')
/** Il valore di un colore del tema, scritto in sei cifre. */
function color(name: string): string {
  const [, value] = new RegExp(`--color-${name}: (#[0-9a-f]+);`).exec(theme) ?? assert.fail(`nel tema non c'è il colore «${name}»`)
  return value.length === 4 ? `#${[...value.slice(1)].map((digit) => digit + digit).join('')}` : value
}
const channels = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
/** Quanto si legge una scritta sul suo fondo, da 1 a 21: il conto dei siti accessibili (WCAG 2.2, 1.4.3). */
function contrast(one: number[], other: number[]): number {
  const light = (rgb: number[]): number => {
    const [red, green, blue] = rgb.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [low, high] = [light(one), light(other)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

test('i numeri di AS-28, AS-139 e AS-30: ogni colore è quello del capitolo 9', () => {
  const wanted = {
    primary: '#00725e', final: '#ff9433', urgent: '#aa420d', warning: '#8a5a00', info: '#225787', points: '#ffd75d',
    foreground: '#103536', 'muted-foreground': '#466569', background: '#f0f5f1', card: '#ffffff',
    'bar-balance': '#8fe3b5', 'bar-urgent': '#ffa184', 'bar-warning': '#ffc24d', 'bar-info': '#9fd0ea',
    'pose-yes': '#2fb463', 'pose-no': '#f0453a',
  }
  for (const [name, value] of Object.entries(wanted)) assert.equal(color(name), value, name)
  // #0a3434, opaco all'85%
  assert.match(theme, /--color-bar: rgb\(10 52 52 \/ 85%\);/)
})

test('i colori: ogni scritta si legge sul suo fondo, almeno 4,5 a 1', () => {
  const pairs = [
    ...['foreground', 'muted-foreground', 'primary', 'urgent', 'warning', 'info'].flatMap((text) => [[text, 'background'], [text, 'card']]),
    ['muted-foreground', 'muted'], ['foreground', 'accent'], ['foreground', 'points'],
    ['primary-foreground', 'primary'], ['primary-foreground', 'primary-hover'], ['final-foreground', 'final'], ['final-foreground', 'final-hover'],
  ]
  const weak = pairs.map(([text, under]) => ({ text, under, ratio: contrast(channels(color(text)), channels(color(under))) })).filter(({ ratio }) => ratio < 4.5)
  assert.deepEqual(weak, [])
  // il bordo di una casella e quello di ciò che si è scelto non sono scritte: ne basta 3 (WCAG 2.2, 1.4.11)
  for (const line of ['input', 'ring']) for (const under of ['background', 'card']) assert.ok(contrast(channels(color(line)), channels(color(under))) >= 3, `${line} su ${under}`)
})

test('i colori: sul vetro scuro delle barre le scritte si leggono, qualunque cosa ci sia sotto', () => {
  const over = (name: string, under: number): number => contrast(channels(color(name)), [10, 52, 52].map((part) => part * 0.85 + under * 0.15))
  for (const name of ['bar-foreground', 'bar-balance', 'bar-warning', 'bar-info']) assert.ok(over(name, 255) >= 4.5, name)
  // Il mattone chiaro ci arriva fino a un pavimento quasi bianco (235 su 255). Sopra una cosa del tutto bianca si ferma a 4,3.
  assert.ok(over('bar-urgent', 235) >= 4.5)
})
