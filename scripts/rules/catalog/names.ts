// Dalle parole dei CSV ai nomi del codice (docs/tecnica/formati.md, 8). Una parola che qui non c'è ferma `npm run catalog`.

export const CATEGORIES = {
  'Scaffalature': 'shelving', 'Refrigerazione e congelamento': 'refrigeration', 'Ortofrutta': 'produce', 'Panetteria e gastronomia': 'bakeryDeli',
  'Abbigliamento': 'clothing', 'Elettronica': 'electronics', 'Espositori specializzati': 'specialDisplays', 'Casse e pagamenti': 'checkouts',
  'Magazzino e logistica': 'stockroom', 'Arredi e attrezzature del personale': 'staff', 'Sicurezza': 'security',
  'Servizi per i clienti': 'customerServices', 'Decorazioni': 'decor', 'Illuminazione': 'lighting', 'Esterni e parcheggi': 'outdoor',
} as const

/** Come sta un arredo (CA-08). */
export const STANDS = {
  'pavimento': 'floor', 'parete': 'wall', 'soffitto': 'ceiling', 'sopra': 'onTop', 'a-terra': 'flat', 'passaggio': 'passage', 'esterno': 'outdoor',
  'piazzale': 'yard',
} as const
export const SIDES = { 'nessuno': 'none', 'fronte': 'front', 'retro': 'back', 'due-lati': 'both', 'tutti': 'all' } as const
export const KEEPS = { 'normale': 'normal', 'freddo': 'cold', 'gelo': 'frozen' } as const
/** Come `KEEPS`; la cella vuota è un arredo che non tiene merce (CA-05). */
export const KEEPS_OR_NONE = { ...KEEPS, '': null } as const
export const YES_NO = { 'sì': true, 'no': false } as const

export const DEMANDS = { 'alta': 'high', 'media': 'medium', 'bassa': 'low' } as const
export const CARRIED = { 'mano': 'hand', 'cestino': 'basket', 'carrello': 'cart', 'ingombrante': 'bulky' } as const
/** Riga per riga, come in AS-24. */
export const COLORS = {
  'bianco': 'white', 'crema': 'cream', 'beige': 'beige', 'giallo': 'yellow', 'oro': 'gold', 'arancione': 'orange', 'rosso': 'red',
  'rosso scuro': 'darkRed', 'rosa': 'pink', 'viola': 'purple', 'blu': 'blue', 'azzurro': 'sky', 'celeste': 'paleBlue', 'verde': 'green',
  'verde chiaro': 'lightGreen', 'verde scuro': 'darkGreen', 'marrone': 'brown', 'grigio': 'gray', 'argento': 'silver', 'nero': 'black',
} as const
export const SHAPE_GROUPS = { 'confezione': 'pack', 'fresco': 'fresh', 'oggetto': 'object' } as const
export const PAID_BY = { 'casella': 'cell', 'bordo': 'edge', 'pezzo': 'piece' } as const
export const ROLE_KINDS = { 'lavora': 'works', 'decide': 'decides' } as const
export const BRANCHES = {
  'Costruzione': 'construction', 'Arredi commerciali': 'storeFurniture', 'Refrigerazione': 'refrigeration', 'Alimentari': 'food',
  'Abbigliamento': 'clothing', 'Tecnologia': 'technology', 'Casa e tempo libero': 'homeLeisure', 'Logistica': 'logistics', 'Personale': 'staff',
  'Infrastrutture': 'infrastructure', 'Sicurezza': 'security', 'Attrattiva': 'appeal', 'Automazione': 'automation',
} as const
/** Che cosa dà a chi entra un portacestini, o una fila di carrelli (CL-70). */
export const LENDS = { 'cestino': 'basket', 'carrello': 'cart' } as const
export const SEASONS = { 'inverno': 'winter', 'primavera': 'spring', 'estate': 'summer', 'autunno': 'autumn', 'tutte': 'all' } as const
