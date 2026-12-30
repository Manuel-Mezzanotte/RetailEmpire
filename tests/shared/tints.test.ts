import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { DARK_INK, TINTS } from '@/shared/tints'
import { ROOT } from './doc'

/** Il contrasto fra due colori, da 1 a 21, come lo calcolano le regole del web (WCAG 2). */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

// Qui ci sono solo i colori di AS-26, AS-17 e AS-21: che si scelgano lo guarda tests/ui/painting.test.tsx, che dipingano tests/rules/painting.test.ts.
test('formati, le tinte: sono trenta, ventiquattro da dipingere, tutte diverse, e i sei colori aziendali', () => {
  assert.equal(TINTS.length, 30)
  for (const { color } of TINTS) assert.match(color, /^#[0-9a-f]{6}$/)
  assert.equal(new Set(TINTS.slice(0, 24).map((tint) => tint.color)).size, 24)
  assert.deepEqual(TINTS.slice(24).map((tint) => tint.color), ['#008577', '#ff9433', '#225787', '#a73d63', '#6b599b', '#103536'])
})

test('formati, le tinte: le ventiquattro da dipingere sono quelle della tabella di AS-26, nello stesso ordine', () => {
  const [, table] = /\*\*AS-26 · [\s\S]*?\n\n(\|[\s\S]*?)\n\n/.exec(readFileSync(path.join(ROOT, 'docs/progetto/9-aspetto.md'), 'utf8')) ?? assert.fail('la tabella di AS-26 non c’è')
  const rows = table.split('\n').slice(2).map((row) => [...row.matchAll(/`(#[0-9a-f]{6})`/g)].map(([, color]) => color))
  // tre colonne, neutre, chiare e forti: le tinte si contano dall'alto in basso
  assert.deepEqual([0, 1, 2].flatMap((column) => rows.map((row) => row[column])), TINTS.slice(0, 24).map(({ color }) => color))
})

test('AS-E3: sopra ogni tinta la scritta è quella che si legge meglio, con un contrasto di almeno 4,5', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00')
  TINTS.forEach(({ color, ink }, tint) => {
    const white = contrast(color, '#ffffff')
    const dark = contrast(color, DARK_INK)
    assert.equal(ink, white > dark ? 'white' : 'dark', `tinta ${tint}, ${color}`)
    assert.ok(Math.max(white, dark) >= 4.5, `tinta ${tint}, ${color}: il contrasto è ${Math.max(white, dark).toFixed(2)}`)
  })
})

test('AS-E2: il contrasto della scritta sui sei colori aziendali; sull’arancio il bianco è bocciato', () => {
  const company = TINTS.slice(24).map(({ color, ink }) => contrast(color, ink === 'white' ? '#ffffff' : DARK_INK).toFixed(1))
  assert.deepEqual(company, ['4.5', '6.0', '7.6', '6.0', '6.0', '13.3'])
  assert.equal(contrast('#ff9433', '#ffffff').toFixed(1), '2.2')
})
