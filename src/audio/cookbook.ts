// Come si prepara ogni suono: il suo programma e quante varianti. Li prepara `painter.ts`, in un processo accanto alla pagina.
import { WAYS, type Voiced } from './mixer'
import { room } from './room'
import { build } from './sounds/build'
import { button } from './sounds/button'
import { CROWD_RATE, CROWDS } from './sounds/chatter'
import { construction } from './sounds/construction'
import { coolerDoor } from './sounds/cooler-door'
import { crate } from './sounds/crate'
import { denied } from './sounds/denied'
import { entranceDoor } from './sounds/entrance-door'
import { levelUp } from './sounds/level-up'
import { place } from './sounds/place'
import { ready } from './sounds/ready'
import { sale } from './sounds/sale'
import { scanner } from './sounds/scanner'
import { shelf } from './sounds/shelf'
import { shopClose } from './sounds/shop-close'
import { shopOpen } from './sounds/shop-open'
import { steps } from './sounds/steps'
import { tablet } from './sounds/tablet'
import { truck } from './sounds/truck'
import { urgent } from './sounds/urgent'
import { warning } from './sounds/warning'
import { lucky, RATE, type Paint, type Samples } from './synth'

/** Che cosa si prepara: un suono, la stanza in cui suonano tutti, o uno dei due giri del brusio. */
export type Dish = Voiced | 'room' | `chatter/${keyof typeof CROWDS}`

/** Nell'ordine in cui possono servire: prima i pulsanti, che si sentono già nel menu; per ultimo il brusio, che da solo costa più di tutti gli altri. */
const PAINTS: Readonly<Record<Dish, Paint>> = {
  room, button, tablet, warning, urgent, shopOpen, denied, place, construction, entranceDoor, steps, shelf, coolerDoor, scanner, sale, crate, build, ready, truck, shopClose, levelUp,
  'chatter/few': CROWDS.few, 'chatter/many': CROWDS.many,
}
export interface Order { readonly dish: Dish; readonly take: number }

/** Tutto ciò che c'è da preparare, in ordine. */
export const orders = (): Order[] => (Object.keys(PAINTS) as Dish[]).flatMap((dish) => Array.from({ length: takesOf(dish) }, (_, take) => ({ dish, take })))

const isVoiced = (name: string): name is Voiced => Object.hasOwn(WAYS, name)
function takesOf(dish: Dish): number {
  const name = dish.split('/')[0]
  if (isVoiced(name)) return WAYS[name].takes
  // la stanza ne ha due, una per orecchio; ogni giro del brusio è uno solo
  return name === 'room' ? 2 : 1
}
/** Lo stesso ordine dà sempre lo stesso suono. */
export const paint = ({ dish, take }: Order): Samples => PAINTS[dish](lucky(take * 1_009 + dish.length), take)
/** A quanti campioni al secondo è scritto. */
export const rateOf = (dish: Dish): number => (dish.startsWith('chatter/') ? CROWD_RATE : RATE)
