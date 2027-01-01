// Gli avvisi della fase 1 (SC-131). La prima riga dice che cosa succede e a chi, al massimo in 60 caratteri; la seconda che cosa fare, in 70.
import { nameOf } from '../../catalog'
import type { Named } from '../../shared/basics'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { Facts } from '../notices'
import type { NoticeTexts } from '../sentences'
import { endingOf } from './endings'

const { money, change, count, hour, weekday } = format.it
const name = (furniture: Named): string => furnitureName(furniture, 'it')

function whatToDo(missing: Facts['product.missing']): string {
  switch (missing.then) {
    case 'coming': return missing.who === undefined ? 'Ci stai già portando la merce.' : `${missing.who} lo sta portando.`
    case 'restock': return 'Nel retro ce n’è: rifornisci.'
    case 'aboard': return 'È ancora sul camion: fai posto e scende.'
    case 'arrives': return `Arriva alle ${hour(missing.at)}.`
    case 'order': return 'Ordina altri colli.'
  }
}

function whichBags(bags: Facts['checkout.bags']): string {
  switch (bags.then) {
    case 'coming': return bags.who === undefined ? 'Ci stai già portando le buste.' : `${bags.who} le sta portando.`
    case 'restock': return 'Nel retro ci sono le buste: rifornisci.'
    case 'aboard': return 'Le buste sono sul camion: fai posto.'
    case 'arrives': return `Le buste nuove arrivano alle ${hour(bags.at)}.`
    case 'serve': return `Servi dove ci sono ancora buste: ${name(bags.other)}.`
    // dopo «che cosa è fermo» intere non ci starebbero (SC-181)
    case 'makeRoom': return bags.stops === undefined ? 'Fai posto allo scarico, poi ordina un collo di buste.' : 'Fai posto allo scarico.'
    case 'tooPoor': return `Per ${bags.stops === undefined ? 'un collo di buste' : 'le buste'} ti mancano ${money(bags.missing)}.`
    case 'order': return 'Ordina un collo di buste.'
  }
}

/** Quando è urgente, prima si legge che cosa è fermo. */
function whatStops(bags: Facts['checkout.bags']): string {
  if (bags.then === 'serve') return ''
  switch (bags.stops) {
    case undefined: return ''
    case 'customers': return plural(bags.waiting, '1 cliente aspetta. ', `${count(bags.waiting)} clienti aspettano. `)
    case 'opening': return 'Il negozio non può aprire. '
  }
}

/** Se sono divisi, un numero per posto: insieme fanno quelli arrivati. */
function whereTheyAre({ crates, stockroom, dock }: Facts['delivery.arrived']): string {
  const aboard = crates - stockroom - dock
  if (stockroom === crates) return plural(crates, 'È in magazzino.', 'Sono tutti in magazzino.')
  if (dock === crates) return plural(crates, 'È allo scarico.', 'Sono tutti allo scarico.')
  if (aboard === crates) return plural(crates, 'È ancora sul camion.', 'Sono ancora sul camion.')
  const [first, ...others] = ([[stockroom, 'in magazzino'], [dock, 'allo scarico'], [aboard, 'sul camion']] as const).filter(([some]) => some > 0)
  return `${[`${plural(first[0], '1 è', `${count(first[0])} sono`)} ${first[1]}`, ...others.map(([some, where]) => `${count(some)} ${where}`)].join(', ')}.`
}

export const notices: NoticeTexts = {
  'save.failing': { first: 'La partita non si salva', second: 'Tieni aperta questa pagina.' },
  'checkout.unserved': ({ furniture, waiting }) => ({
    first: `${name(furniture)}: non serve nessuno`,
    second: plural(waiting, '1 cliente aspetta: servi tu.', `${count(waiting)} clienti aspettano: servi tu.`),
  }),
  'checkout.bags': (bags) => ({
    first: `${name(bags.furniture)}: ${bags.units === 0 ? 'senza buste' : plural(bags.units, 'resta 1 busta', `restano ${count(bags.units)} buste`)}`,
    second: whatStops(bags) + whichBags(bags),
  }),
  'shop.nothingToSell': { first: 'Non c’è niente in vendita', second: 'Assegna un prodotto e porta la merce in sala.' },
  'product.missing': (missing) => ({ first: `${nameOf(missing.product).it}: finit${endingOf(missing.product)} in sala`, second: whatToDo(missing) }),
  'stockroom.full': ({ crates }) => ({
    // non «il magazzino è pieno»: di posto ce ne può essere ancora, nei moduli di altri prodotti (ME-39)
    first: plural(crates, 'Non c’è posto per questo prodotto', 'Non c’è posto per questi prodotti'),
    second: plural(crates, '1 collo è allo scarico: aggiungi uno scaffale.', `${count(crates)} colli sono allo scarico: aggiungi uno scaffale.`),
  }),
  'truck.holding': ({ crates }) => ({
    first: plural(crates, '1 collo è rimasto sul camion', `${count(crates)} colli sono rimasti sul camion`),
    second: plural(crates, 'Fai posto e scende da solo.', 'Fai posto e scendono da soli.'),
  }),
  'parcel.arrived': ({ furniture }) => ({ first: 'È arrivato un pacco', second: `${name(furniture)}: da montare.` }),
  'furniture.ready': ({ furniture, then }) => ({
    first: 'Un arredo è pronto',
    second: name(furniture) + (then === undefined ? '.' : {
      product: ': scegli il prodotto.',
      serve: ': da qui puoi servire i clienti.',
      store: ': la merce che arriva può andare qui.',
    }[then]),
  }),
  'delivery.arrived': (delivery) => ({
    first: plural(delivery.crates, 'È arrivato 1 collo', `Sono arrivati ${count(delivery.crates)} colli`),
    second: whereTheyAre(delivery),
  }),
  'customers.foundNothing': ({ customers, product }) => ({
    first: plural(customers, '1 cliente non ha trovato niente', `${count(customers)} clienti non hanno trovato niente`),
    second: `Il più cercato: ${nameOf(product).it}`,
  }),
  'day.closed': ({ day, money }) => ({ first: `Il conto di ${weekday(day)} è pronto`, second: `Soldi di ${weekday(day)}: ${change(money)}.` }),
  'game.slow': { first: 'Il computer fa fatica', second: 'Con la qualità Bassa il negozio scorre meglio.' },
  'game.updated': { first: 'Il gioco è stato aggiornato', second: 'Ricarica quando vuoi: la partita si salva prima.' },
}
