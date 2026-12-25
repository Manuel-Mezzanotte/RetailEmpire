// Le schede di ciò che si sceglie nel negozio, e «Dipingi».
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { Time } from '../../shared/basics'
import { format, plural } from '../format'
import type { SayingTexts, Topic } from '../sentences'

const { count, duration } = format.it
/** Un minuto cominciato conta intero, come in `duration`. */
const minutes = (time: Time): string => { const n = Math.ceil(time / 1_000); return `${count(n)} ${plural(n, 'minuto', 'minuti')}` }

export const cards = {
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
