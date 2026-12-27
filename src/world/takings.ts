// L'incasso (docs/tecnica/negozio-3d.md, 4.5; AS-102): un cliente ha pagato, e «+13,00 €» compare accanto allo schermo della cassa, sale piano e
// svanisce. Il cartoncino lo disegna `signs.ts`, come le altre scritte.
import type { Cents, Slot } from '../shared/basics'
import type { Language } from '../text'
import { format } from '../text'
import type { Head } from './above'
import { Aside, above, headOf } from './above'
import { NORMAL_DISTANCE } from './camera'
import type { StandingFurniture } from './furniture'
import type { Sign, ToScreen } from './signs'
import { HIGHEST } from './signs'

/** Quanto dura, al massimo quanto dice AS-101, e quanto ci mette a comparire e a svanire: secondi di chi guarda. Di quanto sale, in punti. */
const LASTS = 1.5, COMES = 0.12, GOES = 0.5, RISES = 20
/** Fin dove si vede: la distanza normale. Da più lontano, con dodici casse, lo schermo si riempirebbe di numeri. */
const FAR = NORMAL_DISTANCE
/** Metà del cartoncino, in punti: ci sta fino a «+999,00 €». */
const HALF = 36

/**
 * Da dove si guarda, e come. `calm`: chi gioca ha chiesto di ridurre il movimento; `scale`: quanti punti dello schermo è lungo un metro.
 * `heads`: chi è fermo lì intorno, e ciò che si vede già sopra gli arredi.
 */
export interface Seen { readonly floor: number; readonly distance: number; readonly language: Language; readonly calm: boolean; readonly toScreen: ToScreen; readonly scale: number; readonly heads: readonly Head[] }

export class Takings {
  private shown: { readonly checkout: Slot; readonly total: Cents; age: number; readonly aside: Aside }[] = []
  /** Quanto è passato dall'ultimo fotogramma. */
  private passed = 0

  /** Un cliente ha pagato. A una cassa svelta il numero nuovo prende il posto di quello di prima. */
  add(checkout: Slot, total: Cents): void { this.shown = [...this.shown.filter((one) => one.checkout !== checkout), { checkout, total, age: 0, aside: new Aside() }] }
  clear(): void { this.shown = [] }

  /** Passa un fotogramma. Dà `true` finché c'è un numero da far salire. */
  update(seconds: number): boolean {
    this.passed = seconds
    this.shown = this.shown.filter((one) => (one.age += seconds) < LASTS)
    return this.shown.length > 0
  }

  signs(standing: (slot: Slot) => Pick<StandingFurniture, 'at' | 'look'> | null, { floor, distance, language, calm, toScreen, scale, heads }: Seen): Sign[] {
    if (distance > FAR) return []
    return this.shown.flatMap(({ checkout, total, age, aside }) => {
      const one = standing(checkout)
      if (!one || one.look.place.floor !== floor) return []
      const { x, clear: y, posts } = above(one, toScreen), room = { half: HALF, top: y - HIGHEST - RISES, bottom: y }
      const { right, up } = aside.place(x, room, posts.map((post) => headOf(post, toScreen, scale)), heads, this.passed, calm)
      const left = 1 - age / LASTS, risen = calm ? 0 : RISES * (1 - left * left), alpha = calm ? 1 : Math.min(1, age / COMES, (LASTS - age) / GOES)
      return [{ text: format[language].income(total), x: x + right, y: y - up - risen, alpha }]
    })
  }
}
