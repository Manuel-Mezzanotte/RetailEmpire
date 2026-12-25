// Le voci del registro (SO-17). Una fase nuova aggiunge le sue; quelle già usate non cambiano nome, perché stanno nei salvataggi.
export type MoneyKind =
  | 'sale'        // un cliente paga
  | 'goods'       // un ordine di merce, con il suo trasporto
  | 'furniture'   // un arredo
  | 'works'       // un lavoro sull'edificio o sul piazzale
  | 'land'        // un terreno
  | 'resale'      // ciò che torna vendendo un arredo, o togliendo un pezzo di edificio o di piazzale
