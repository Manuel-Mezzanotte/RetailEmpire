// Le schede di ciò che si sceglie nel negozio, e «Dipingi».
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { Cents } from '../../shared/basics'
import { format } from '../format'
import type { SayingTexts, Topic } from '../sentences'

const { money, count, duration, minutes } = format.it

export const cards = {
  /** Ciò che si legge nella scheda di un arredo (SC-59). */
  thing: {
    words: {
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
      'parcel.toBuild': ({ left }) => `Da montare: ${minutes(left)}.`,
      'product.missing': ({ product }) => `${nameOf(product).it}: nessun pezzo in sala.`,
      'shelves.free': 'Nessun prodotto: scegli che cosa metterci.',
      'nothing.missing': 'Non manca niente.',
      'modules.room': 'Qui c’è ancora posto.',
      'modules.full': 'Qui è tutto pieno.',
    } satisfies SayingTexts,
  },
} satisfies Topic
