// Come finisce una parola che parla di un prodotto: «finito», «finita», «finiti», «finite» (SC-182). In inglese non cambia mai.
import { nameOf } from '../../catalog'
import type { CatalogId } from '../../shared/basics'

export type Ending = 'o' | 'a' | 'i' | 'e'

/** Un prodotto di una fase nuova si aggiunge qui: tests/text/names.test.ts si ferma se ne manca uno. */
const ENDINGS: Readonly<Record<CatalogId, Ending>> = {
  'butter': 'o', 'couscous': 'o', 'cream': 'a', 'eggs': 'e', 'flour': 'a', 'fresh-milk': 'o', 'fresh-pasta': 'a', 'lactose-free-milk': 'o', 'mozzarella': 'a',
  'olive-oil': 'o', 'penne': 'e', 'polenta': 'a', 'pudding': 'o', 'rice': 'o', 'ricotta': 'a', 'salt': 'o', 'spaghetti': 'i', 'sugar': 'o', 'vinegar': 'o', 'yogurt': 'o',
  // dalla fase 2
  'apple-juice': 'o', 'apples': 'e', 'bananas': 'e', 'beans': 'i', 'beer': 'a', 'bell-peppers': 'i', 'breadsticks': 'i', 'broccoli': 'i', 'burger-patties': 'i',
  'candy': 'e', 'canned-tuna': 'o', 'carrots': 'e', 'cereal': 'i', 'chewing-gum': 'e', 'chicken': 'o', 'chickpeas': 'i', 'chocolate': 'o', 'cocoa': 'o', 'cod': 'o',
  'coffee': 'o', 'cola': 'a', 'cookies': 'i', 'crackers': 'i', 'eggplants': 'e', 'energy-drink': 'a', 'fish-sticks': 'i', 'frozen-pizza': 'a', 'grapes': 'a',
  'ground-beef': 'o', 'hazelnut-spread': 'a', 'honey': 'o', 'ice-cream-cones': 'i', 'ice-pops': 'i', 'iced-tea': 'o', 'jam': 'a', 'ketchup': 'o', 'kiwis': 'i',
  'lasagna': 'e', 'lemon-lime-soda': 'a', 'lemonade': 'a', 'lemons': 'i', 'lettuce': 'a', 'mayonnaise': 'a', 'melons': 'i', 'minestrone': 'o', 'muesli': 'o',
  'mussels': 'e', 'onions': 'e', 'orange-soda': 'a', 'oranges': 'e', 'oven-fries': 'e', 'peanuts': 'e', 'pear-juice': 'o', 'pears': 'e', 'peas': 'i',
  'peeled-tomatoes': 'i', 'pesto': 'o', 'popcorn': 'o', 'potato-chips': 'e', 'potatoes': 'e', 'red-wine': 'o', 'rusks': 'e', 'salmon': 'o', 'sausages': 'e',
  'sea-bass': 'o', 'sea-bream': 'a', 'shrimp': 'i', 'snack-bars': 'e', 'sorbet': 'o', 'sparkling-water': 'a', 'sparkling-wine': 'o', 'spinach': 'i', 'squid': 'i',
  'steak': 'a', 'still-water': 'a', 'strawberries': 'e', 'sweetcorn': 'o', 'taralli': 'i', 'tea': 'o', 'tomato-puree': 'a', 'tomatoes': 'i', 'watermelons': 'e',
  'white-wine': 'o', 'zucchini': 'e',
}
export const endingOf = (product: CatalogId): Ending => ENDINGS[product] ?? 'o'

/** Davanti a una vocale, o a una «h» che non si sente, e davanti a «sp», «z», «y» e ai suoni come loro, l'articolo cambia. */
const VOWEL = /^[haeiouàèéìòù]/i, HARD = /^(?:s[^aeiou]|z|y|x|gn|ps|pn)/i
/** Un prodotto con il suo articolo: «il latte fresco», «lo yogurt», «gli spaghetti», «l’olio d’oliva». Solo dove parla una persona (SC-182). */
export function theProduct(product: CatalogId): string {
  const { it } = nameOf(product), name = it.charAt(0).toLowerCase() + it.slice(1), vowel = VOWEL.test(name), hard = HARD.test(name)
  switch (endingOf(product)) {
    case 'o': return vowel ? `l’${name}` : `${hard ? 'lo' : 'il'} ${name}`
    case 'a': return vowel ? `l’${name}` : `la ${name}`
    case 'i': return `${vowel || hard ? 'gli' : 'i'} ${name}`
    case 'e': return `le ${name}`
  }
}
