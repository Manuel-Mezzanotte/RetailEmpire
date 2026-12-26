// «Finanze»: il conto di un giorno (SC-86).
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { format, plural } from '../format'
import type { Topic } from '../sentences'

const { count, weekday } = format.it
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)
const customerCount = (customers: number): string => plural(customers, '1 cliente', `${count(customers)} clienti`)

export const finance = {
  account: {
    // il pulsante si chiama così dovunque (SC-161)
    buttons: { goThere: 'Portami lì' },
    info: {
      goods: 'Quanto erano costati i pezzi venduti. La merce comprata e non ancora venduta qui non conta.',
    },
    words: {
      title: 'Conto',
      day: ({ day }: { day: number }) => `${capital(weekday(day))} · giorno ${count(day)}`,
      soFar: 'finora',
      before: 'Il giorno prima',
      after: 'Il giorno dopo',
      // le righe (SO-34)
      income: 'Incassi',
      goods: 'Merce venduta',
      margin: 'Margine lordo',
      bags: 'Buste',
      transport: 'Trasporto',
      profit: 'Utile',
      // chi è entrato: quanti hanno pagato, quanti no e perché (CL-98)
      customers: 'Clienti',
      receipts: 'Scontrini',
      without: 'Usciti senza comprare',
      missing: ({ customers }: { customers: number }) => `Prodotto mancante · ${customerCount(customers)}`,
      price: ({ customers }: { customers: number }) => `Prezzo troppo alto · ${customerCount(customers)}`,
      closing: ({ customers }: { customers: number }) => `Il negozio chiudeva · ${customerCount(customers)}`,
    },
  },
} satisfies Topic
