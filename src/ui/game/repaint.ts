// Le foto del cestino e del carrello sono ritratti del negozio verde e arancio. Qui si ridipinge la plastica con i colori di un altro negozio, e
// la spesa che c'è dentro resta com'è.
import { TINTS } from '@/shared/tints'

/** Nella foto ogni colore è quello della plastica per quanta luce prende, più un po' di riflesso bianco: si contano così, e poi si rifanno. */
type Rgb = readonly [red: number, green: number, blue: number]
/** I colori del negozio della foto: il verde e l'arancio aziendali. */
const PHOTO_MAIN = 24, PHOTO_SECOND = 25
/** Il tondo sul fianco del cestino: il centro e quanto è largo e alto, in parti della foto. L'arancio si cerca solo lì: dentro il cestino c'è anche il pane. */
const DISC = { x: 0.685, y: 0.73, across: 0.155, down: 0.19 } as const
/** Quanto un punto può scostarsi dal verde della plastica: fino a `SAME` è plastica, da `OTHER` è un'altra cosa; in mezzo si sfuma. */
const SAME = 0.25, OTHER = 0.5
/** Sotto `DARK` di luce è il ferro del manico, da `LIT` è plastica, anche se all'ombra. */
const DARK = 0.04, LIT = 0.1

const toLight = (value: number): number => (value <= 10 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4)
const toScreen = (light: number): number => 255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055)
const rgbOf = (tint: number): Rgb => {
  const color = parseInt(TINTS[tint].color.slice(1), 16)
  return [toLight(color >> 16), toLight((color >> 8) & 255), toLight(color & 255)]
}

/** Ridipinge una foto, sul posto: quattro numeri per punto, come li dà una tela. */
export function repaint(data: Uint8ClampedArray, width: number, height: number, of: 'basket' | 'cart', { main, second }: { readonly main: number; readonly second: number }): void {
  const newMain = rgbOf(main), newSecond = rgbOf(second)
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] === 0) continue
    const x = (at / 4) % width / width, y = Math.floor(at / 4 / width) / height
    const isDisc = of === 'basket' && ((x - DISC.x) / DISC.across) ** 2 + ((y - DISC.y) / DISC.down) ** 2 < 1
    const point: Rgb = [toLight(data[at]), toLight(data[at + 1]), toLight(data[at + 2])], { green, orange, white, how } = isDisc ? onDisc(point) : onSide(point)
    for (let one = 0; one < 3; one++) data[at + one] = data[at + one] * (1 - how) + toScreen(Math.max(0, Math.min(1, green * newMain[one] + orange * newSecond[one] + white))) * how
  }
}

/** Di che cosa è fatto un punto: quanto verde, quanto arancio e quanto bianco. `how`: quanto è davvero plastica da ridipingere, fra 0 e 1. */
interface Made { readonly green: number; readonly orange: number; readonly white: number; readonly how: number }
const GREEN = rgbOf(PHOTO_MAIN), ORANGE = rgbOf(PHOTO_SECOND)
const between = (value: number, from: number, to: number): number => Math.min(1, Math.max(0, (value - from) / (to - from)))

/** Fuori dal tondo: il rosso e il verde dicono quanta plastica c'è, e il blu se è davvero quella. */
function onSide([red, green, blue]: Rgb): Made {
  const light = (green - red) / (GREEN[1] - GREEN[0]), white = red - light * GREEN[0]
  if (light <= 0) return { green: 0, orange: 0, white, how: 0 }
  const off = Math.abs(blue - white - light * GREEN[2]) / (light * GREEN[1])
  return { green: light, orange: 0, white, how: between(light, DARK, LIT) * between(-off, -OTHER, -SAME) }
}

/** Sul tondo e sul suo bordo c'è solo plastica. Il rosso viene tutto dall'arancio, e il verde che avanza è quello del cestino; un po' che avanza è solo luce. */
function onDisc([red, green]: Rgb): Made {
  const orange = red / ORANGE[0], rest = Math.max(0, green - orange * ORANGE[1]) / GREEN[1], light = orange + rest, share = between(orange / Math.max(light, 0.001), 0.3, 0.8)
  return { green: light * (1 - share), orange: light * share, white: 0, how: between(light, DARK, LIT) }
}
