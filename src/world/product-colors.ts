// I due colori di ogni prodotto (AS-24, AS-33): il primo lo dice il catalogo; il secondo, per tappo e fascia, si ricava dal codice del
// prodotto, sempre uguale (docs/tecnica/modelli.md, 7).
import { getProduct } from '../catalog'
import type { CatalogId } from '../shared/basics'
import { textId } from '../shared/dice'

/** AS-24, con i nomi del catalogo. */
export const PRODUCT_COLORS = {
  white: '#f7f7f2', cream: '#f7ebc8', beige: '#dcc39a', yellow: '#f5c518', gold: '#c4932a', orange: '#f5862b', red: '#cf2e2b', darkRed: '#8a1f30', pink: '#f08bb0',
  purple: '#7a49ad', blue: '#1f58b5', sky: '#4aaee6', paleBlue: '#bfe3f2', green: '#2c8340', lightGreen: '#a4d35e', darkGreen: '#1b5533', brown: '#7a4a2b', gray: '#9aa5a8',
  silver: '#c6ced3', black: '#26292c',
} as const satisfies Readonly<Record<string, string>>
type ColorName = keyof typeof PRODUCT_COLORS

/** Con che cosa sta bene ogni colore: tre compagni che se ne staccano. Quale tocca a un prodotto lo dice il suo codice. */
const COMPANIONS: Readonly<Record<ColorName, readonly [ColorName, ColorName, ColorName]>> = {
  white: ['blue', 'red', 'green'], cream: ['brown', 'red', 'darkGreen'], beige: ['brown', 'darkRed', 'green'], yellow: ['red', 'blue', 'brown'], gold: ['darkRed', 'cream', 'black'],
  orange: ['cream', 'darkRed', 'yellow'], red: ['yellow', 'white', 'cream'], darkRed: ['gold', 'cream', 'pink'], pink: ['white', 'red', 'purple'], purple: ['paleBlue', 'yellow', 'white'],
  blue: ['white', 'yellow', 'paleBlue'], sky: ['white', 'blue', 'yellow'], paleBlue: ['blue', 'purple', 'red'], green: ['yellow', 'white', 'lightGreen'], lightGreen: ['darkGreen', 'white', 'purple'],
  darkGreen: ['lightGreen', 'gold', 'cream'], brown: ['cream', 'orange', 'gold'], gray: ['yellow', 'blue', 'darkGreen'], silver: ['blue', 'red', 'black'], black: ['gold', 'red', 'silver'],
}

export function colorsOf(product: CatalogId): { readonly main: string; readonly second: string } {
  const name = getProduct(product).color as ColorName, companions = COMPANIONS[name]
  return { main: PRODUCT_COLORS[name], second: PRODUCT_COLORS[companions[(textId(product) >>> 0) % companions.length]] }
}
