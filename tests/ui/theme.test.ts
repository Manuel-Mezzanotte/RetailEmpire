// I colori dell'interfaccia: sono quelli del capitolo 9, e le scritte si leggono. Le misure di SC-170 le guarda parts.game.ts, perché
// solo il browser sa quanto è larga la finestra.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { contrast } from './looking'

const theme = readFileSync(path.resolve(import.meta.dirname, '../../src/ui/theme.css'), 'utf8')
/** Il valore di un colore del tema, scritto in sei cifre. */
function color(name: string): string {
  const [, value] = new RegExp(`--color-${name}: (#[0-9a-f]+);`).exec(theme) ?? assert.fail(`nel tema non c'è il colore «${name}»`)
  return value.length === 4 ? `#${[...value.slice(1)].map((digit) => digit + digit).join('')}` : value
}
const channels = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

test('i numeri di AS-28, AS-139 e AS-30: ogni colore è quello del capitolo 9, e della posa', () => {
  const wanted = {
    // il pulsante principale, ciò che è scelto, e gli spessori di STILE-E.md
    main: '#3d96f5', 'main-low': '#1c74dc', 'main-edge': '#11519f', chosen: '#ffdc74', 'chosen-low': '#ffc233', 'chosen-edge': '#c98508', 'chosen-foreground': '#3d2a00',
    // i soldi, e l'etichetta del prezzo
    gain: '#0c8752', 'gain-edge': '#1f9d68', loss: '#cf2f3b', 'loss-edge': '#dd5560', 'chosen-loss': '#9c1c27', missed: '#6547c9', 'missed-edge': '#8a72dc', tag: '#ffd34e',
    fill: '#eab35f', 'fill-low': '#d18f35', hours: '#0c8752', 'hours-low': '#0a7346',
    // i segni degli avvisi; «attenzione» scritta a parole è lo stesso arancio più scuro
    urgent: '#cf2f3b', 'warning-mark': '#e2761b', warning: '#a4550c', info: '#55688a',
    foreground: '#1d2f4d', 'muted-foreground': '#55688a', 'muted-on-tray': '#51648a', 'gain-on-tray': '#0a7346', 'loss-on-tray': '#bc2b36', tray: '#e8f2f9', 'tray-low': '#d6e4ee', 'tray-edge': '#a5bccc', card: '#ffffff', edge: '#b3c7d6', dash: '#8fabbe',
    // AS-139: nelle barre non c'è una seconda serie più chiara
    bar: '#ffffff', 'bar-balance': '#0c8752', 'bar-urgent': '#cf2f3b', 'bar-warning': '#a4550c', 'bar-info': '#55688a',
    'pose-yes': '#2fb463', 'pose-no': '#f0453a',
  }
  for (const [name, value] of Object.entries(wanted)) assert.equal(color(name), value, name)
})

test('AS-21: ogni scritta si legge sul suo fondo, almeno 4,5 a 1; il bianco sul blu almeno 3, perché è da 20 in su', () => {
  const ratio = ([text, under]: readonly [string, string]): number => contrast(channels(color(text)), channels(color(under)))
  const pairs: readonly (readonly [string, string])[] = [
    ...['foreground', 'muted-foreground', 'gain', 'loss', 'missed', 'urgent', 'warning', 'info', 'main-low'].map((text) => [text, 'card'] as const),
    // il vassoio in basso è più scuro: lì il secondario, il verde e il rosso hanno il loro colore
    ...['foreground', 'muted-on-tray', 'gain-on-tray', 'loss-on-tray'].flatMap((text) => [[text, 'tray'], [text, 'tray-low']] as const),
    ...['chosen-foreground', 'chosen-muted', 'chosen-loss'].flatMap((text) => [[text, 'chosen'], [text, 'chosen-low']] as const),
    ['chosen-foreground', 'tag'], ['white', 'foreground'], ['white', 'urgent'], ['white', 'info'], ['white', 'hours'], ['white', 'hours-low'],
  ]
  assert.deepEqual(pairs.filter((pair) => ratio(pair) < 4.5), [])
  assert.ok(ratio(['white', 'main']) >= 3 && ratio(['white', 'main-low']) >= 4.5)
  // un segno, il bordo di una casella e quello di ciò che si è scelto con Tab non sono scritte: ne basta 3 (WCAG 2.2, 1.4.11)
  assert.deepEqual(([['white', 'warning-mark'], ['input', 'card'], ['ring', 'card'], ['ring', 'tray'], ['ring', 'tray-low']] as const).filter((pair) => ratio(pair) < 3), [])
})
