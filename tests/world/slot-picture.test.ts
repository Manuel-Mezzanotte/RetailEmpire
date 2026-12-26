// L'immagine di uno slot (docs/tecnica/negozio-3d.md, 4.6; docs/tecnica/salvataggi.md, 4), con una tela finta: quanto pesa lo decide la prova.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { slotPicture } from '../../src/world/slot-picture'
import { openPage } from './page'

interface Copy { readonly from: number; readonly area: readonly number[]; readonly to: readonly [number, number] }

/** Una pagina le cui tele scrivono immagini di tanti byte, secondo il tipo e la qualità chiesti. `null`: quel tipo non lo sanno scrivere, e danno un PNG. */
function page(context: TestContext, weigh: (kind: string, quality: number) => number | null) {
  const copies: Copy[] = [], asked: string[] = []
  const canvas = (width: number, height: number) => ({
    width, height,
    getContext() { return { drawImage: (from: { width: number }, ...area: number[]) => { copies.push({ from: from.width, area: area.slice(0, 4), to: [area[6], area[7]] }) } } },
    toBlob(done: (file: Blob) => void, kind: string, quality: number) {
      asked.push(`${kind} ${quality}`)
      const weight = weigh(kind, quality)
      done(new Blob([new Uint8Array(weight ?? 200_000)], { type: weight === null ? 'image/png' : kind }))
    },
  })
  const before = globalThis.document
  Object.assign(globalThis, { document: { createElement: () => canvas(300, 150) } })
  context.after(() => { Object.assign(globalThis, { document: before }) })
  return { copies, asked, view: (width: number, height: number) => canvas(width, height) as unknown as HTMLCanvasElement }
}

test('PA-87: l’immagine è larga 480 punti e alta 270, ed è la parte di mezzo della vista', async (context) => {
  const { copies, view } = page(context, () => 20_000)
  assert.equal((await slotPicture(view(1600, 1200)))?.length, 20_000)
  // di una vista 4:3 si perdono 150 punti sopra e 150 sotto
  assert.deepEqual(copies[0].area, [0, 150, 1600, 900])
  assert.deepEqual(copies.at(-1)?.to, [480, 270])
  copies.length = 0
  await slotPicture(view(3840, 1080))
  assert.deepEqual(copies[0].area, [960, 0, 1920, 1080])
})

test('PA-87: si rimpicciolisce a metà alla volta, perché la merce non diventi un puntinato', async (context) => {
  const { copies, view } = page(context, () => 20_000)
  await slotPicture(view(3840, 2160))
  assert.deepEqual(copies.map(({ from, to }) => [from, to[0]]), [[3840, 3840], [3840, 1920], [1920, 960], [960, 480]])
})

test('PA-87: pesa al massimo 40 kB: se è troppo pesante si riprova con una qualità più bassa', async (context) => {
  const { asked, view } = page(context, (_, quality) => Math.round(quality * 100_000))
  // 60.000 e 45.000 byte sono troppi: il limite è 40.960
  assert.equal((await slotPicture(view(1280, 720)))?.length, 30_000)
  assert.deepEqual(asked, ['image/webp 0.6', 'image/webp 0.45', 'image/webp 0.3'])
})

test('PA-87: 40.960 byte ci stanno, uno in più no', async (context) => {
  const { view } = page(context, (_, quality) => (quality === 0.6 ? 40_961 : 40_960))
  assert.equal((await slotPicture(view(1280, 720)))?.length, 40_960)
})

test('PA-87: Safari non sa scrivere WebP e dà un PNG, che il sito rifiuta: allora si chiede un JPEG', async (context) => {
  const { asked, view } = page(context, (kind, quality) => (kind === 'image/webp' ? null : Math.round(quality * 80_000)))
  assert.equal((await slotPicture(view(1280, 720)))?.length, 36_000)
  assert.deepEqual(asked, ['image/webp 0.6', 'image/jpeg 0.6', 'image/jpeg 0.45'])
})

test('PA-87: se non c’è verso si salva senza immagine', async (context) => {
  const { view } = page(context, () => 50_000)
  assert.equal(await slotPicture(view(1280, 720)), null)
})

test('PA-87: di una finestra senza misure non si fa nessuna immagine', async (context) => {
  const { asked, view } = page(context, () => 20_000)
  assert.equal(await slotPicture(view(0, 0)), null)
  assert.deepEqual(asked, [])
})

test('PA-87: se fare l’immagine si rompe, chi salva riceve «niente» e l’errore resta scritto', async (context) => {
  const written = context.mock.method(console, 'error', () => {}), { world, painter } = openPage()
  painter.picture = () => Promise.reject(new Error('la tela non si legge'))
  assert.equal(await world.picture(), null)
  assert.match(String(written.mock.calls[0]?.arguments[0]), /la tela non si legge/)
})
