// La sorte (docs/tecnica/regole.md, 4). Sta qui e non nelle regole perché la usa anche dress.ts (modelli.md, 8.3).
// Non c'è un generatore che va avanti: ogni tiro dipende solo da ciò che lo chiede. Solo operazioni fra interi a 32 bit, uguali in ogni browser.

/**
 * I flussi: ogni uso della sorte ha il suo numero, che non cambia e non si riusa. Tutti i numeri sono nella tabella di regole.md, 4;
 * qui ci sono solo quelli che si usano già. Chi ne usa uno nuovo lo aggiunge, con il numero della tabella, e non lo scrive mai a mano:
 * lo stesso numero scritto in due posti cambierebbe la sorte senza nessun errore.
 */
export const STREAM = {
  clothes: 0,         // di ogni persona: un pezzo dei suoi vestiti; al posto del seme c'è `look` (AS-82)
  name: 1,            // di ogni gruppo: chi fa la spesa, donna o uomo, nome e cognome (CL-02)
  look: 2,            // di ogni gruppo: il numero da cui vengono viso e vestiti (AS-82)
  patience: 3,        // di ogni gruppo: quanta pazienza ha (CL-09)
  leavesAll: 4,       // di ogni gruppo: se gli manca un essenziale, lascia tutto? (CL-06)
  takesSimilar: 5,    // di ogni gruppo: accetta un prodotto simile? (CL-06)
  buysOnImpulse: 6,   // di ogni gruppo: compra d'impulso? (CL-06)
  wantsToCome: 10,    // quel giorno vorrebbe venire? (CL-15)
  minute: 11,         // a che minuto vorrebbe venire (CL-16)
  people: 13,         // in quanti sono (CL-05)
  threshold: 14,      // con quale attrattiva si muove (CL-18)
  firstHalfHour: 15,  // in che minuto della prima mezz'ora, se era chiuso (CL-17)
  items: 20,          // quanti articoli ha la lista (CL-05, CL-40)
  bigShop: 21,        // di una famiglia: è la spesa grande? (CL-42)
  budget: 22,         // quanti soldi ha (CL-49)
  comesAnyway: 23,    // viene lo stesso, se non vendi niente che gli serve? (CL-145)
  needed: 24,         // di ogni prodotto che i clienti chiedono: oggi gli serve? (CL-144)
  listOrder: 25,      // di ogni prodotto che gli serve: in che ordine entra nella lista (CL-43)
  fromShelves: 26,    // di ogni posto della lista: si sceglie fra gli esposti o fra tutti (CL-40, CL-46)
  units: 27,          // di ogni articolo: quanti pezzi (CL-47)
  matters: 28,        // di ogni articolo: quanto importa (CL-48)
  maxPrice: 29,       // di ogni articolo: il prezzo massimo (SO-06)
} as const
export type Stream = (typeof STREAM)[keyof typeof STREAM]

function mix(h: number, k: number): number {
  k = Math.imul(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593)
  h ^= k; h = (h << 13) | (h >>> 19); return (Math.imul(h, 5) + 0xe6546b64) | 0
}
/** Un intero da 0 a 4 294 967 295, sempre lo stesso per gli stessi numeri. */
export function roll(seed: number, stream: Stream, a = 0, b = 0, c = 0): number {
  let h = seed | 0
  h = mix(h, stream); h = mix(h, a); h = mix(h, b); h = mix(h, c)
  h ^= 16; h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
/** Un intero da 0 a n−1. */
export const pick = (n: number, seed: number, stream: Stream, a?: number, b?: number, c?: number): number =>
  Math.floor((roll(seed, stream, a, b, c) * n) / 4294967296)
/** Da un id del catalogo a un numero. Non cambia mai: cambierebbero tutte le liste della spesa. */
export function textId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = mix(h, id.charCodeAt(i))
  return h
}
