// Gli avvisi della fase 1 (SC-131). La prima riga dice che cosa succede e a chi, al massimo in 60 caratteri; la seconda che cosa fare, in 70.
import { nameOf } from '../../catalog'
import type { Named } from '../../shared/basics'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { Facts } from '../notices'
import type { NoticeTexts } from '../sentences'

const { money, count, hour, weekday } = format.it
const name = (furniture: Named): string => furnitureName(furniture, 'it')

function whatToDo(missing: Facts['product.missing']): string {
  switch (missing.then) {
    case 'coming': return missing.who === undefined ? 'Ci stai già portando la merce.' : `${missing.who} lo sta portando.`
    case 'restock': return 'Nel retro ce n’è: rifornisci.'
    case 'arrives': return `Arriva alle ${hour(missing.at)}.`
    case 'order': return 'Ordina altri colli.'
  }
}

function whichBags(bags: Facts['checkout.bags']): string {
  switch (bags.then) {
    case 'coming': return bags.who === undefined ? 'Ci stai già portando le buste.' : `${bags.who} le sta portando.`
    case 'restock': return 'Nel retro ci sono le buste: rifornisci.'
    case 'arrives': return `Le buste nuove arrivano alle ${hour(bags.at)}.`
    case 'order': return 'Ordina un collo di buste.'
  }
}

/** Quando è urgente, prima si legge che cosa è fermo. */
function whatStops(bags: Facts['checkout.bags']): string {
  switch (bags.stops) {
    case undefined: return ''
    case 'customers': return plural(bags.waiting, '1 cliente aspetta. ', `${count(bags.waiting)} clienti aspettano. `)
    case 'opening': return 'Il negozio non può aprire. '
  }
}

function whereTheyAre({ crates, stockroom, dock }: Facts['delivery.arrived']): string {
  if (dock === 0 && stockroom === crates) return plural(crates, 'È in magazzino.', 'Sono tutti in magazzino.')
  if (stockroom === 0 && dock === crates) return plural(crates, 'È allo scarico.', 'Sono tutti allo scarico.')
  return `${plural(stockroom, '1 è', `${count(stockroom)} sono`)} in magazzino, ${count(dock)} allo scarico.`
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
  'product.missing': (missing) => ({ first: `${nameOf(missing.product).it}: nessun pezzo in sala`, second: whatToDo(missing) }),
  'stockroom.full': ({ crates }) => ({
    first: 'Il magazzino è pieno',
    second: plural(crates, '1 collo è rimasto allo scarico.', `${count(crates)} colli sono rimasti allo scarico.`),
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
    first: plural(delivery.crates, 'Oggi è arrivato 1 collo', `Oggi sono arrivati ${count(delivery.crates)} colli`),
    second: whereTheyAre(delivery),
  }),
  'day.closed': ({ day, profit }) => ({ first: `Il conto di ${weekday(day)} è pronto`, second: `Utile ${money(profit)}.` }),
  'game.slow': { first: 'Il computer fa fatica', second: 'Con la qualità Bassa il negozio scorre meglio.' },
  'game.updated': { first: 'Il gioco è stato aggiornato', second: 'Ricarica quando vuoi: la partita si salva prima.' },
}
