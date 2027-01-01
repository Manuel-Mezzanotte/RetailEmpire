// Nella fase 1 è sempre giorno e fuori è sempre primavera (AS-60, AS-70): a qualunque ora e in qualunque stagione si apra una partita, il negozio è
// disegnato uguale, punto per punto. L'orologio e il calendario li fa andare chi scrive le barre.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { changed, still } from './pictures'

/** Un giorno dura 1.440 minuti e comincia a mezzanotte; una stagione dura quattordici giorni (PA-51). */
const at = (day: number, hour: number): number => (day - 1) * 1440 + hour * 60

/** Il negozio pieno con un pezzo di prato, d'alberi e di strada, a quest'ora. */
const address = (now: number): string => `/dev/load-test?quality=medium&x=60&z=78&distance=40&turn=0.4&now=${now}`
async function picture(page: Page): Promise<Buffer> {
  await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
  return still(page)
}

test('AS-60, AS-70: alle due di notte, la sera, d’autunno e d’inverno il negozio e ciò che ha intorno si vedono come la mattina del primo giorno', () =>
  withPage(address(at(1, 8)), async (page) => {
    const first = await picture(page)
    for (const [name, now] of [['le due di notte', at(1, 2)], ['le otto di sera, in autunno', at(30, 20)], ['mezzogiorno, in inverno', at(50, 12)]] as const) {
      await page.goto(address(now))
      const much = await changed(page, first, await picture(page))
      assert.ok(much < 0.0005, `${name}: è diverso il ${(much * 100).toFixed(2)}% dell’immagine`)
    }
  }))
