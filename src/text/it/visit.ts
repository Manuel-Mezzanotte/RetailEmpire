// La visita di un cliente: chi è, che cosa fa, com'è andata la sua lista, a che cosa pensa (SC-65, CL-129, CL-130).
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts. Le frasi intere le fa ../visit.ts.
import type { CatalogId } from '../../shared/basics'
import { format, plural } from '../format'
import type { Topic } from '../sentences'
import { theProduct } from './endings'

const { count } = format.it

export const visit = {
  words: {
    // sotto il nome: «Studentessa, 2 visite», «Famiglia di 3, 17 visite»; per chi è uscito «Studentessa, sabato 09:15»
    profiles: {
      student: 'Studente', worker: 'Lavoratore', family: 'Famiglia', senior: 'Cliente anziano', wealthy: 'Alto potere di spesa', visitor: 'Viene a volte',
      regular: 'Cliente abituale', techFan: 'Appassionato di tecnologia',
    },
    profilesHer: {
      student: 'Studentessa', worker: 'Lavoratrice', family: 'Famiglia', senior: 'Cliente anziana', wealthy: 'Alto potere di spesa', visitor: 'Viene a volte',
      regular: 'Cliente abituale', techFan: 'Appassionata di tecnologia',
    },
    family: ({ people }: { people: number }) => `Famiglia di ${count(people)}`,
    visits: ({ visits }: { visits: number }) => plural(visits, '1 visita', `${count(visits)} visite`),
    // le due barre, per chi legge ad alta voce
    satisfaction: 'Soddisfazione',
    patience: 'Pazienza',
    // che cosa fa: una riga piccola e, sotto, una in evidenza
    seeks: 'Cerca',
    coming: 'Sta arrivando',
    browsing: 'Guarda in giro',
    full: { hand: 'Ha le mani piene.', basket: 'Il cestino è pieno.', cart: 'Il carrello è pieno.' },
    done: 'Ha finito la spesa.',
    toCheckout: 'Va alla cassa',
    inLine: ({ minutes }: { minutes: number }) => (minutes < 1 ? 'In fila' : `In fila da ${plural(minutes, '1 minuto', `${count(minutes)} minuti`)}`),
    paying: 'Sta pagando',
    goesOut: 'Esce con la spesa',
    // non ha niente con sé, e non è colpa di niente: il negozio chiudeva
    goesOutEmpty: 'Sta uscendo',
    // e sotto la causa
    givesUp: 'Se ne va',
    finished: 'Visita finita',
    // perché va via senza comprare (CL-98)
    causes: {
      parkingFull: 'Parcheggio pieno', traffic: 'Traffico all’ingresso', nothingSold: 'Niente di ciò che cercava', missing: 'Prodotto mancante', price: 'Prezzo troppo alto',
      noBags: 'Buste finite', queue: 'Attesa alla cassa', blocked: 'Passaggio bloccato', tooFar: 'Strada troppo lunga',
    },
    // i tre numeri: quanto vale ciò che ha preso, gli articoli trovati, il budget
    holds: { hand: 'In mano', basket: 'Nel cestino', cart: 'Nel carrello' },
    found: 'Trovati',
    foundOf: ({ found, wanted }: { found: number; wanted: number }) => `${count(found)} su ${count(wanted)}`,
    budget: 'Ha con sé',
    // sotto un articolo della lista. Si accorda con il prodotto, che si legge subito sopra (SC-182)
    toTake: 'da prendere',
    missing: { o: 'manca', a: 'manca', i: 'mancano', e: 'mancano' },
    price: { o: 'troppo caro', a: 'troppo cara', i: 'troppo cari', e: 'troppo care' },
    noRoom: { o: 'non ci sta', a: 'non ci sta', i: 'non ci stanno', e: 'non ci stanno' },
    notTaken: { o: 'non preso', a: 'non presa', i: 'non presi', e: 'non prese' },
    similar: 'un simile',
    without: 'ne fa a meno',
    extra: 'in più',
    list: 'La sua lista',
    // i pensieri (CL-130): parla una persona, e l'articolo c'è
    thoughts: 'I suoi pensieri',
    thinks: {
      goodPrices: 'I prezzi mi sembrano buoni.',
      tooDear: 'Qui costa troppo.',
      notFound: ({ product }: { product: CatalogId }) => `Non trovo ${theProduct(product)}.`,
      nothingSold: 'Qui non c’è niente che mi serve.',
      longQueue: 'Questa fila non finisce più.',
      noBags: 'Qui sono finite le buste.',
      foundAll: 'Ho trovato tutto.',
      wantsBasket: 'Con un cestino prenderei altro.',
      wantsCart: 'Con un carrello prenderei altro.',
      noPlants: 'Qui non c’è nemmeno una pianta.',
      noParking: 'Nemmeno un posto libero.',
    },
  },
} satisfies Topic
