// Come si prepara ogni suono: il suo programma e quante varianti. Li prepara `painter.ts`, in un processo accanto alla pagina.
import type { SoundName } from '../shared/sounds'
import { WAYS } from './mixer'
import { room } from './room'
import { build } from './sounds/build'
import { button } from './sounds/button'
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
import { lucky, type Paint, type Samples } from './synth'

/** Che cosa si prepara: un suono, o la stanza in cui suonano tutti. */
export type Dish = SoundName | 'room'

/** Nell'ordine in cui possono servire: prima i pulsanti, che si sentono già nel menu. */
const PAINTS: Readonly<Record<Dish, Paint>> = {
  room, button, tablet, warning, urgent, shopOpen, denied, place, construction, entranceDoor, steps, shelf, coolerDoor, scanner, sale, crate, build, ready, truck, shopClose, levelUp,
}
export interface Order { readonly dish: Dish; readonly take: number }

/** Tutto ciò che c'è da preparare, in ordine. La stanza ne ha due, una per orecchio. */
export const orders = (): Order[] => (Object.keys(PAINTS) as Dish[]).flatMap((dish) => Array.from({ length: dish === 'room' ? 2 : WAYS[dish].takes }, (_, take) => ({ dish, take })))
/** Lo stesso ordine dà sempre lo stesso suono. */
export const paint = ({ dish, take }: Order): Samples => PAINTS[dish](lucky(take * 1_009 + dish.length), take)
