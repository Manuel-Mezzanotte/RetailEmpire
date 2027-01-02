// Le parole del gioco nelle due lingue (SC-187): una cosa ha un nome solo, in ogni schermata. L'italiano è quello di docs/PROGETTO.md.
// In fondo a ogni riga, le parole che non si usano al suo posto: la prova si ferma se ne trova una.
export const WORDS: readonly { readonly it: string; readonly en: string; readonly notIt?: readonly string[]; readonly notEn?: readonly string[] }[] = [
  { it: 'negozio', en: 'store', notEn: ['shop', 'shops'] },
  { it: 'terreno', en: 'land' },
  { it: 'sala', en: 'sales floor' },
  { it: 'retro', en: 'back room' },
  { it: 'scarico', en: 'loading dock' },
  { it: 'magazzino', en: 'stockroom' },
  { it: 'arredo', en: 'piece of furniture', notEn: ['fixture', 'fixtures', 'furnishing', 'furnishings'] },
  { it: 'cassa', en: 'checkout', notEn: ['till', 'tills', 'register', 'registers', 'cash desk'] },
  { it: 'ripiano', en: 'shelf', notIt: ['mensola', 'mensole'] },
  { it: 'collo', en: 'crate', notIt: ['scatola', 'scatole', 'cartone', 'cartoni'], notEn: ['box', 'boxes', 'carton', 'cartons'] },
  { it: 'pezzo', en: 'item' },
  { it: 'cestino', en: 'basket' },
  { it: 'carrello', en: 'cart', notEn: ['trolley', 'trolleys'] },
  { it: 'modulo', en: 'module' },
  { it: 'pacco', en: 'package', notEn: ['parcel', 'parcels'] },
  { it: 'cliente', en: 'customer', notEn: ['client', 'clients', 'shopper', 'shoppers'] },
  { it: 'fila', en: 'line', notEn: ['queue', 'queues'] },
  { it: 'montare', en: 'assemble' },
  { it: 'conto del giorno', en: 'statement' },
  { it: 'turno', en: 'shift', notIt: ['orario di lavoro', 'orari di lavoro'] },
  // l'inglese è quello americano, come nel catalogo
  { it: 'colore', en: 'color', notEn: ['colour', 'colours'] },
]
