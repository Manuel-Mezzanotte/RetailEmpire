// L'incasso (docs/tecnica/negozio-3d.md, 4.5; AS-102): un cliente ha pagato, e «+13,00 €» compare sopra la cassa, sale piano e svanisce. Il
// cartoncino lo disegna `signs.ts`, come le altre scritte.
import { getFurniture } from '../catalog'
import type { Cents, Slot } from '../shared/basics'
import type { Language } from '../text'
import { format } from '../text'
import { NORMAL_DISTANCE } from './camera'
import type { StandingFurniture } from './furniture'
import { toGround } from './grid'
import type { Sign, ToScreen } from './signs'

/** Quanto dura, e quanto ci mette a comparire e a svanire: secondi di chi guarda. Di quanto sale, in punti della pagina. */
const LASTS = 1.6, COMES = 0.12, GOES = 0.5, RISES = 20
/** Fin dove si vede: la distanza normale. Da più lontano, con dodici casse, lo schermo si riempirebbe di numeri. */
const FAR = NORMAL_DISTANCE
/** Chi serve e chi paga stanno in mezzo, uno davanti e uno dietro: fin dove arriva la testa, quant'è larga la sua metà e quanto stanno lontani, in metri. */
const HEAD = 1.7, HALF = 0.3, AWAY = 0.5
/** Metà del cartoncino, in punti. E in quanto posto, di lato, il numero passa da sopra la cassa a sopra una testa mentre si gira la vista, in metri. */
const CARD = 36, SLOPE = 0.5

/** Da dove si guarda, e come. `calm`: chi gioca ha chiesto di ridurre il movimento; `scale`: quanti punti dello schermo è lungo un metro. */
export interface Seen { readonly floor: number; readonly distance: number; readonly language: Language; readonly calm: boolean; readonly toScreen: ToScreen; readonly scale: number }

export class Takings {
  private shown: { readonly checkout: Slot; readonly total: Cents; age: number }[] = []

  /** Un cliente ha pagato. A una cassa svelta il numero nuovo prende il posto di quello di prima. */
  add(checkout: Slot, total: Cents): void { this.shown = [...this.shown.filter((one) => one.checkout !== checkout), { checkout, total, age: 0 }] }
  clear(): void { this.shown = [] }

  /** Passa un fotogramma. Dà `true` finché c'è un numero da far salire. */
  update(seconds: number): boolean {
    this.shown = this.shown.filter((one) => (one.age += seconds) < LASTS)
    return this.shown.length > 0
  }

  signs(standing: (slot: Slot) => Pick<StandingFurniture, 'at' | 'look'> | null, { floor, distance, language, calm, toScreen, scale }: Seen): Sign[] {
    if (distance > FAR) return []
    return this.shown.flatMap(({ checkout, total, age }) => {
      const one = standing(checkout)
      if (!one || one.look.place.floor !== floor) return []
      const { at, look } = one, { width, depth, height } = getFurniture(look.model), { x } = toScreen(at.x, height / 1000, at.z)
      // sta appena sopra la cassa, anche sopra lo spigolo più lontano: lì c'è lo schermo
      const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dz]) => toGround(at, (dx * width) / 2, (dz * depth) / 2)), y = Math.min(...corners.map((corner) => toScreen(corner.x, height / 1000, corner.z).y))
      // se dietro c'è la testa di chi serve o di chi paga, comincia sopra di lei
      const over = [1, -1].map((side) => {
        const spot = toGround(at, 0, side * (depth / 2 + AWAY)), head = toScreen(spot.x, HEAD, spot.z)
        return Math.max(0, y - head.y) * Math.min(1, Math.max(0, 1 - (Math.abs(head.x - x) - CARD - HALF * scale) / (SLOPE * scale)))
      })
      const left = 1 - age / LASTS, up = calm ? 0 : RISES * (1 - left * left), alpha = calm ? 1 : Math.min(1, age / COMES, (LASTS - age) / GOES)
      return [{ text: format[language].income(total), x, y: y - Math.max(...over) - up, alpha }]
    })
  }
}
