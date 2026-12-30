// «Il computer fa fatica» (SC-154): quando il negozio 3D lo dice, e quando no.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FrameRate } from '../../src/world/frame-rate'
import { openPage } from './page'
import { snapshot } from './shop'

/** Fa passare tanti secondi con tanti fotogrammi al secondo. Restituisce a che secondo l'ha detto, o `null`. */
function pass(rate: FrameRate, seconds: number, fps: number, from = 0): number | null {
  for (let i = 0; i <= seconds * fps; i++) if (rate.frame((from + i / fps) * 1000) !== null) return Math.round(i / fps)
  return null
}

test('SC-154: si dice dopo trenta secondi sotto i 25 fotogrammi; a 26 no, e nemmeno se di quattro misure solo due sono lente', () => {
  assert.equal(pass(new FrameRate(), 60, 20), 30)
  assert.equal(pass(new FrameRate(), 60, 26), null)
  const half = new FrameRate()
  for (let second = 0; second < 60; second += 2) assert.deepEqual([pass(half, 1, 15, second), pass(half, 0.98, 60, second + 1)], [null, null])
})

test('SC-154: il negozio lo dice una volta sola per partita; mai in Bassa, e mai per il tempo passato a pagina nascosta', async () => {
  const start = async (quality: 'low' | 'medium') => {
    const page = openPage()
    page.world.settings({ quality, language: 'it', calm: false })
    await page.open(snapshot())
    return { page, slow: (seconds: number): number => { for (let i = 0; i < seconds * 15; i++) { page.freeze(0.05); page.frames() } return page.told('slow').length } }
  }
  const { page, slow } = await start('medium')
  assert.equal(slow(20), 0)
  // si guarda un'altra scheda e si torna: si ricomincia a contare
  page.look()
  assert.equal(slow(25), 0)
  assert.equal(slow(15), 1)
  assert.equal(slow(60), 1)
  assert.equal(await start('low').then((low) => low.slow(60)), 0)
})
