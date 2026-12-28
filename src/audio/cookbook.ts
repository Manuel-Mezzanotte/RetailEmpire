// Come si prepara ogni suono: il suo programma e quante varianti. Li prepara `painter.ts`, in un processo accanto alla pagina.
import { WAYS, type Voiced } from './mixer'
import { room } from './room'
import { entranceDoor } from './sounds/entrance-door'
import { SALES } from './sounds/sale'
import { scanner } from './sounds/scanner'
import { steps } from './sounds/steps'
import { lucky, type Paint, type Samples } from './synth'

export type Proposal = keyof typeof SALES
/** Che cosa si prepara: un suono, la stanza in cui suonano tutti, o una delle tre proposte per l'incasso. */
export type Dish = Voiced | 'room' | `sale/${Proposal}`

const PAINTS: Partial<Record<Dish, Paint>> = {
  entranceDoor, room, sale: SALES.A, scanner, steps, 'sale/A': SALES.A, 'sale/B': SALES.B, 'sale/C': SALES.C,
}
export interface Order { readonly dish: Dish; readonly take: number }

/** Tutto ciò che c'è da preparare, nell'ordine in cui può servire: prima i pulsanti, che si sentono già nel menu. */
export function orders(proposals: boolean): Order[] {
  const first: readonly Dish[] = ['room', 'button', 'tablet'], rest = (Object.keys(PAINTS) as Dish[]).filter((dish) => !first.includes(dish) && (proposals || !dish.includes('/')))
  return [...first, ...rest].flatMap((dish) => (PAINTS[dish] ? Array.from({ length: takesOf(dish) }, (_, take) => ({ dish, take })) : []))
}
const isVoiced = (dish: string): dish is Voiced => Object.hasOwn(WAYS, dish)
/** La stanza ne ha due, una per orecchio. */
const takesOf = (dish: Dish): number => {
  const name = dish.split('/')[0]
  return isVoiced(name) ? WAYS[name].takes : 2
}
/** Lo stesso ordine dà sempre lo stesso suono. */
export function paint({ dish, take }: Order): Samples {
  const recipe = PAINTS[dish]
  if (!recipe) throw new Error(`Non c'è un programma per il suono «${dish}»`)
  return recipe(lucky(take * 1_009 + dish.length))
}
