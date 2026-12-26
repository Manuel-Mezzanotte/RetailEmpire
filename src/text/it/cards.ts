// Le schede di ciò che si sceglie nel negozio, e «Dipingi».
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { Cents, Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import { sayReason } from '../reasons'
import type { SayingTexts, Topic } from '../sentences'

const { money, count, duration, hour, weekday } = format.it
/** Quando si apre, o si chiude; se non è oggi, anche il giorno. Una chiusura alle 24:00 è ancora del giorno che finisce (PA-58). */
interface Change { readonly at: Time; readonly today: boolean }
const opens = ({ at, today }: Change): string => `${today ? '' : `${weekday(dayOf(at))} `}alle ${hour(at)}`
function closes({ at, today }: Change): string {
  if (dayOf(at) === dayOf(at - 1)) return today ? `alle ${hour(at)}` : `a ${weekday(dayOf(at))} alle ${hour(at)}`
  return today ? 'a mezzanotte' : `alla mezzanotte di ${weekday(dayOf(at - 1))}`
}
const closed = (closing: boolean): string => (closing ? 'In chiusura' : 'Chiuso')

export const cards = {
  /** Ciò che si legge nella scheda di un arredo (SC-59). */
  thing: {
    buttons: {
      build: 'Monta',
    },
    words: {
      // chi se ne occupa: per ora può essere solo il proprietario (SC-57)
      building: 'Lo stai già montando.',
      bringing: 'Ci stai già portando la merce.',
      shelf: ({ shelf }: { shelf: number }) => `Ripiano ${count(shelf)}`,
      module: ({ shelf }: { shelf: number }) => `Modulo ${count(shelf)}`,
      noProduct: 'Nessun prodotto',
      finished: 'Finito in tutta la sala',
      paid: ({ paid }: { paid: Cents }) => `Pagato ${money(paid)}`,
    },
  },
  /** Che cosa succede adesso: la prima riga di ogni scheda (SC-56), una per ogni codice di src/shared/pages/saying.ts. Si legge con `sayCard`. */
  says: {
    words: {
      'parcel.onTheWay': ({ left }) => `Arriva tra ${duration(left)}`,
      'parcel.toBuild': ({ left }) => `Da montare: ${duration(left)}.`,
      'product.missing': ({ product }) => `${nameOf(product).it}: nessun pezzo in sala.`,
      'bags.missing': 'Qui mancano le buste di carta.',
      'shelves.free': 'Nessun prodotto: scegli che cosa metterci.',
      'nothing.missing': 'Non manca niente.',
      'modules.room': 'Qui c’è ancora posto.',
      'modules.full': 'Qui è tutto pieno.',
      'owner.idle': 'Non stai facendo niente.',
      'owner.going': 'Stai andando dove hai cliccato.',
      'owner.build': ({ furniture }) => `Stai montando: ${furnitureName(furniture, 'it')}.`,
      'owner.restock': ({ product }) => `Stai rifornendo: ${nameOf(product).it}.`,
      'owner.takeBack': ({ product }) => `Stai riportando indietro: ${nameOf(product).it}.`,
      'owner.putBack': ({ product }) => `Stai rimettendo a posto: ${nameOf(product).it}.`,
      'owner.store': ({ product }) => `Stai portando in magazzino: ${nameOf(product).it}.`,
      'dock.holding': ({ crates }) =>
        plural(crates, '1 collo è rimasto sul camion: fai posto e scende da solo.', `${count(crates)} colli sono rimasti sul camion: fai posto e scendono da soli.`),
      'dock.full': 'Lo scarico è pieno.',
      'dock.crates': ({ crates }) => plural(crates, 'Qui c’è 1 collo.', `Qui ci sono ${count(crates)} colli.`),
      'dock.empty': 'Qui non c’è niente.',
      'truck.brings': ({ crates }) => `Porta ${plural(crates, '1 collo', `${count(crates)} colli`)}.`,
      'truck.holding': ({ crates }) => plural(crates, '1 collo è rimasto a bordo: non c’è posto.', `${count(crates)} colli sono rimasti a bordo: non c’è posto.`),
      'shop.openUntil': (change) => `Aperto fino ${closes(change)}.`,
      'shop.openAlways': 'Aperto finché non premi “Chiudi ora”.',
      'shop.closedUntil': ({ closing, ...change }) => `${closed(closing)}. Riapre ${opens(change)}.`,
      'shop.closedAlways': ({ closing }): string => (closing ? 'In chiusura. Poi resta chiuso finché non premi “Apri ora”.' : 'Chiuso finché non premi “Apri ora”.'),
      'shop.notYetOpened': 'Chiuso. La prima volta si apre a mano.',
      'shop.cannotOpen': ({ closing, why }) => `${closed(closing)}. ${sayReason(why, 'it')}`,
    } satisfies SayingTexts,
  },
} satisfies Topic
