// Le tinte di «Dipingi» (capitolo 2, CO-120; capitolo 9, AS-26). Senza browser: si legge l'HTML del riquadro, e lo si confronta con la tabella del progetto.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Tint } from '@/shared/basics'
import type { Painting } from '@/ui/game/controls'
import { PaintPanel } from '@/ui/game/paint-panel'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { ROOT } from '../shared/doc'

/** Il nome e il colore di ogni tinta della tabella di AS-26, una colonna dopo l'altra. */
function table(): string[] {
  const [, rows] = /\*\*AS-26 · [\s\S]*?\n\n(\|[\s\S]*?)\n\n/.exec(readFileSync(path.join(ROOT, 'docs/progetto/9-aspetto.md'), 'utf8')) ?? assert.fail('la tabella di AS-26 non c’è')
  const cells = rows.split('\n').slice(2).map((row) => [...row.matchAll(/([^|`]+) `(#[0-9a-f]{6})`/g)].map(([, name, color]) => `${name.trim()} ${color}`))
  return [0, 1, 2].flatMap((column) => cells.map((row) => row[column]))
}
/** I gruppi di tinte del riquadro: di ogni pulsante il nome e il colore. */
function groups(main: Tint, second: Tint): Map<string, string[]> {
  const shop = { controls: {}, company: { symbol: 0, main, second }, view: null } as unknown as ShownShop, open = { part: 'walls', whole: false, tint: main, dropper: false, spots: [] } as unknown as Painting
  const html = renderToStaticMarkup(<ShopContext value={shop}><PaintPanel open={open} /></ShopContext>), all = new Map<string, string[]>()
  for (const [, label, inside] of html.matchAll(/role="group" aria-label="([^"]*)"[^>]*>((?:(?!role="group").)*)/gs)) {
    const tints = [...inside.matchAll(/<button[^>]*>/g)].flatMap(([button]) => { const color = /--tint:(#[0-9a-f]{6})/.exec(button), name = /aria-label="([^"]*)"/.exec(button); return color && name ? [`${name[1]} ${color[1]}`] : [] })
    if (tints.length) all.set(label, tints)
  }
  return all
}

test('CO-120, AS-26: in «Dipingi» si sceglie fra le 24 tinte della tabella, ognuna con il suo nome, più i due colori del negozio, e nessun’altra', () => {
  const wanted = table()
  assert.equal(new Set(wanted).size, 24)
  assert.deepEqual([...groups(24, 25).values()], [wanted, ['Verde #008577', 'Arancio #ff9433']])
  // i colori aziendali sono quelli di chi gioca, non sempre gli stessi
  assert.deepEqual([...groups(28, 27).values()], [wanted, ['Viola #6b599b', 'Lampone #a73d63']])
})
