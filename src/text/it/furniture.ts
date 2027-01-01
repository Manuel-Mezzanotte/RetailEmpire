// A che cosa serve un arredo (SC-222): una frase per ogni arredo che si può comprare, al massimo 100 caratteri. La chiave è l'id del catalogo.
import type { CatalogId } from '../../shared/basics'

export const furniture = {
  'wall-shelf-small': 'Un ripiano per un prodotto solo, nello spazio di una casella.',
  'wall-shelf-large': 'Un ripiano lungo per un prodotto solo: tiene molti più pezzi, e si rifornisce meno spesso.',
  'gondola-small': 'Due ripiani, uno per lato: due prodotti diversi in mezzo alla sala.',
  'fridge-single-door': 'Tiene al freddo latte, burro e yogurt, che su uno scaffale non possono stare.',
  'fridge-double-door': 'Dieci ripiani freddi dietro due porte: fino a dieci prodotti diversi.',
  'checkout-compact': 'Qui i clienti pagano: senza una cassa pronta il negozio non apre.',
  'storage-rack-small': 'Tiene nel retro la merce che in sala non ci sta, pronta per rifornire.',
  'cold-storage-rack': 'Tiene nel retro la merce che vuole il freddo, pronta per rifornire i frigoriferi.',
} satisfies Readonly<Record<CatalogId, string>>
