// Le pagine del tablet: Costruisci, Prodotti, la scheda di un prodotto, Finanze.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { format, plural } from '../format'
import type { Topic } from '../sentences'

const { count } = format.it

export const tablet = {
  build: {
    buttons: { buy: 'Compra' },
    words: {
      // le categorie (SC-73)
      all: 'Tutto',
      shelving: 'Scaffali',
      refrigeration: 'Refrigerazione',
      checkouts: 'Casse',
      stockroom: 'Magazzino',
      categories: 'Categorie',
      search: 'Cerca un arredo',
      items: ({ items }: { items: number }) => plural(items, '1 articolo', `${count(items)} articoli`),
      nothing: 'Non c’è niente con questo nome.',
      // quanto contiene (SC-75), con un prodotto che ci va: «5 ripiani · Latte fresco 8 l’uno»
      shelf: ({ product, units }: { product: CatalogId; units: number }) => `1 ripiano · ${nameOf(product).it} ${count(units)}`,
      shelves: ({ shelves, product, units }: { shelves: number; product: CatalogId; units: number }) => `${count(shelves)} ripiani · ${nameOf(product).it} ${count(units)} l’uno`,
      modules: ({ shelves, product, units }: { shelves: number; product: CatalogId; units: number }) => `${count(shelves)} moduli · ${nameOf(product).it} ${count(units)} l’uno`,
      bags: ({ units }: { units: number }) => plural(units, '1 busta', `${count(units)} buste`),
    },
  },
} satisfies Topic
