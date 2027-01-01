// Niente lampi (capitolo 9, AS-108): nessuna cosa pulsa più di una volta al secondo. Si guardano le cose del negozio che vanno e vengono da
// sole, cioè le icone sopra gli arredi, e si leggono gli stili delle schermate, dove un'animazione che ricomincia da sé si scrive in una riga.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { getFurniture } from '../../src/catalog'
import { Camera } from '../../src/world/camera'
import { standing } from '../../src/world/grid'
import type { From } from '../../src/world/icons'
import { Icons } from '../../src/world/icons'
import { runningShop } from './running'

const FRAME = 1 / 60, SOURCES = path.resolve(import.meta.dirname, '../../src')

/** Quante volte, al massimo in un secondo, qualcosa torna a farsi vedere dopo essere calato. `seen`: quanto si vede, a ogni fotogramma. */
function pulses(seen: readonly number[]): number {
  const again: number[] = []
  let falling = false
  for (let i = 1; i < seen.length; i++) {
    if (seen[i] < seen[i - 1]) falling = true
    else if (seen[i] > seen[i - 1] && falling) { falling = false; again.push(i) }
  }
  return Math.max(0, ...again.map((from, i) => again.slice(i).filter((at) => at - from < 1 / FRAME).length))
}

/** Uno stile che ricomincia da solo prima di un secondo. Una transizione non conta: va una volta sola, quando chi gioca fa qualcosa. */
function flashes(text: string): string[] {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, ''), found: string[] = []
  // nei CSS `animation: nome 300ms infinite`, nelle classi `animate-[nome_300ms_infinite]`
  for (const [all, inFile, inClass] of code.matchAll(/(?<![-\w])animation\s*:\s*([^;}]+)|\banimate-\[([^\]]+)\]/g)) {
    const words = (inFile ?? inClass).split(/[\s_,]+/), [, much, unit] = words.map((word) => /^(\d*\.?\d+)(ms|s)$/.exec(word)).find(Boolean) ?? []
    if (words.some((word) => word === 'infinite' || (/^\d+$/.test(word) && Number(word) > 1)) && Number(much) / (unit === 'ms' ? 1000 : 1) < 1) found.push(all.trim())
  }
  // scritte a pezzi non si sa quanto durano: si scrivono tutte in una riga, e così si leggono
  for (const [all] of code.matchAll(/animation-(?:iteration-count|duration)\s*:[^;}]+|\biterations\s*:/g)) found.push(all.trim())
  return found
}

test('AS-108: in un negozio che lavora le icone sopra gli arredi compaiono e spariscono, ma nessuna più di una volta al secondo', async () => {
  // il conto sa riconoscere un lampo: due volte al secondo sì, una ogni due secondi no
  const blinking = (every: number): number[] => Array.from({ length: 600 }, (_, i) => Number((i * FRAME) % every < every / 2))
  assert.deepEqual([pulses(blinking(0.5)), pulses(blinking(2)), pulses([0, 1, 1, 1])], [2, 1, 0])

  // la telecamera sta ferma e nessuno copre niente: un'icona si riconosce dal posto in cui sta
  const shop = await runningShop(20), { play } = shop, icons = new Icons(), camera = new Camera(), seen = new Map<string, number[]>()
  camera.resize(1280, 720)
  const from: From = { floor: 0, calm: false, toScreen: (x, y, z) => camera.toScreen(x, y, z), scale: camera.scale, heads: [], busy: new Set(), high: () => undefined }
  let frames = 0
  shop.run(180, () => {
    icons.update(play.shop.furniture, (slot) => { const one = play.shop.furniture.get(slot); return one ? { look: one.now, at: standing(one.now.place, getFurniture(one.now.model)) } : null }, FRAME, from)
    for (const { x, alpha } of icons.placed) {
      const where = x.toFixed(1), past = seen.get(where) ?? seen.set(where, []).get(where)
      if (past) past[frames] = alpha
    }
    frames++
  })
  const all = [...seen.values()].map((past) => Array.from({ length: frames }, (_, i) => past[i] ?? 0))
  // almeno una è sparita ed è tornata: altrimenti non si sarebbe guardato niente
  assert.deepEqual(all.map(pulses).filter((times) => times > 1), [])
  assert.ok(all.some((one) => pulses(one) === 1), `si sono viste ${all.length} icone, e nessuna è tornata`)
})

test('AS-108: negli stili delle schermate nessuna animazione ricomincia da sola prima di un secondo', () => {
  // si riconoscono quelle veloci, e si lasciano stare quelle lente e quelle che vanno una volta sola
  for (const one of ['.a { animation: blink 300ms infinite; }', '.a { animation: 0.2s linear 3 blink }', 'className="animate-[blink_0.5s_infinite]"', '.a { animation-duration: 0.1s }', 'box.animate(steps, { duration: 90, iterations: 9 })']) assert.equal(flashes(one).length, 1, one)
  for (const one of ['.a { animation: spin 1s linear infinite; }', '.a { animation: rise 200ms ease-out; }', 'className="animate-[turn_2s_infinite] animate-spin"', '/* animation: blink 1ms infinite */']) assert.deepEqual(flashes(one), [], one)

  const files = readdirSync(SOURCES, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(css|ts|tsx)$/.test(file))
  assert.ok(files.some((file) => file.endsWith('theme.css')) && files.length > 100, `${files.length} file`)
  assert.deepEqual(files.flatMap((file) => flashes(readFileSync(path.join(SOURCES, file), 'utf8')).map((one) => `${file}: ${one}`)), [])
})
