// Il cestino e il carrello della scheda di un cliente nei colori del negozio (SC-65). Qui i conti sui punti; che si veda davvero lo prova
// cards-customer.game.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import { TINTS } from '@/shared/tints'
import { repaint } from '@/ui/game/repaint'

type Point = readonly [red: number, green: number, blue: number, alpha: number]
const WIDTH = 100, HEIGHT = 100, NOTHING: Point = [0, 0, 0, 0]
const colorOf = (tint: number): Point => { const all = parseInt(TINTS[tint].color.slice(1), 16); return [all >> 16, (all >> 8) & 255, all & 255, 255] }
/** Una foto tutta vuota con un punto solo, ridipinta: com'è quel punto dopo. */
function after(point: Point, of: 'basket' | 'cart', main: number, second: number, x = 20, y = 70): number[] {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4), at = (y * WIDTH + x) * 4
  data.set(NOTHING)
  data.set(point, at)
  repaint(data, WIDTH, HEIGHT, of, { main, second })
  return [...data.slice(at, at + 4)]
}
const near = (one: readonly number[], other: readonly number[], what: string): void => assert.ok(one.every((value, at) => Math.abs(value - other[at]) <= 6), `${what}: ${one.join(' ')} invece di ${other.join(' ')}`)
const COMPANY = [24, 25, 26, 27, 28, 29]

test('SC-65: la plastica del cestino e del carrello prende il primo colore del negozio, e il tondo del cestino il secondo', () => {
  for (const main of COMPANY) for (const second of COMPANY) {
    near(after(colorOf(24), 'basket', main, second), colorOf(main), `cestino ${main}`)
    near(after(colorOf(24), 'cart', main, second), colorOf(main), `carrello ${main}`)
    near(after(colorOf(25), 'basket', main, second, 68, 73), colorOf(second), `tondo ${second}`)
  }
})

test('SC-65: all’ombra la plastica resta più scura, e la spesa, il bianco e il ferro restano come sono', () => {
  const sum = (point: readonly number[]): number => point[0] + point[1] + point[2]
  assert.ok(sum(after([0, 90, 80, 255], 'basket', 27, 24)) < sum(after(colorOf(24), 'basket', 27, 24)))
  const others: readonly (readonly [string, Point])[] = [['insalata', [70, 150, 30, 255]], ['cartone del latte', [236, 232, 222, 255]], ['pacco giallo', [235, 190, 20, 255]], ['pomodoro', [200, 40, 25, 255]], ['pane', [205, 130, 50, 255]], ['ferro', [22, 32, 34, 255]]]
  for (const [what, point] of others) near(after(point, 'basket', 27, 24), point, what)
  assert.deepEqual(after(NOTHING, 'basket', 27, 24), NOTHING)
})
