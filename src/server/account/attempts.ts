// I tentativi sbagliati di entrare (PA-08; docs/tecnica/salvataggi.md, 7). Stanno in memoria: nel database non c'è mai un indirizzo di rete.
import { isIPv6 } from 'node:net'

const MINUTE = 60_000, HOUR = 60 * MINUTE
/** Quanto si aspetta dopo troppi errori. */
const WAIT = 15 * MINUTE
/** Quanti nomi, indirizzi e browser si tengono a mente. Quattro password alla volta non bastano a riempirli di attese. */
const REMEMBERED = 10_000

/** Chi prova: ciò che ha scritto e da dove. Un browser in cui quell'account è già entrato conta invece per conto suo. */
export type Who = { readonly name: string; readonly address: string } | { readonly knownBrowser: string }
/** Un tentativo cominciato. Conta come sbagliato da subito: così cento insieme non passano prima della prima risposta. */
export interface Attempt {
  /** Era giusto: gli errori di fila si azzerano. */
  readonly right: () => void
  /** Il sito non ha saputo rispondere: è come se non ci fosse stato. */
  readonly undo: () => void
}

/** Un conto di errori: con `most` in `within` millisecondi si aspetta, e poi si riparte da zero. */
function createTally(most: number, within: number, now: () => number) {
  const entries = new Map<string, { readonly mistakes: number[]; until: number }>()

  /** Dimentica ciò che è vecchio; se è comunque troppo, i più vecchi fra quelli che non stanno aspettando. */
  function forget(time: number): void {
    // l'ordine della mappa è quello dell'ultimo errore: il primo ancora fresco ferma la ricerca
    for (const [key, { mistakes, until }] of entries) {
      if (until > time || (mistakes.at(-1) ?? 0) > time - within) break
      entries.delete(key)
    }
    for (const [key, { until }] of entries) {
      if (entries.size <= REMEMBERED) break
      if (until <= time) entries.delete(key)
    }
  }
  return {
    /** Quanti millisecondi mancano prima di poter riprovare. */
    left: (key: string): number => Math.max(0, (entries.get(key)?.until ?? 0) - now()),
    /** Segna un errore, e restituisce la funzione che lo toglie. */
    add(key: string): () => void {
      const time = now(), before = entries.get(key)
      // finita un'attesa si riparte da zero
      const entry = before && before.until === 0 ? before : { mistakes: [], until: 0 }
      while (entry.mistakes.length > 0 && entry.mistakes[0] <= time - within) entry.mistakes.shift()
      entry.mistakes.push(time)
      if (entry.mistakes.length >= most) entry.until = time + WAIT
      entries.delete(key)
      entries.set(key, entry)
      forget(time)
      return () => {
        entry.mistakes.splice(entry.mistakes.indexOf(time), 1)
        if (entry.mistakes.length < most) entry.until = 0
      }
    },
    clear: (key: string): void => { entries.delete(key) },
  }
}

export interface Attempts {
  /** Un tentativo nuovo; oppure, se ce ne sono già stati troppi, fra quanti secondi si può riprovare. */
  begin(who: Who): Attempt | { readonly wait: number }
}

export function createAttempts(now: () => number): Attempts {
  // «di fila» vale per un giorno: un errore di ieri non fa aspettare chi sbaglia oggi
  const names = createTally(10, 24 * HOUR, now), browsers = createTally(10, 24 * HOUR, now), addresses = createTally(50, HOUR, now)
  return {
    begin(who) {
      const counts = 'knownBrowser' in who
        ? [{ tally: browsers, key: who.knownBrowser }]
        : [{ tally: names, key: who.name }, { tally: addresses, key: who.address }]
      const wait = Math.max(...counts.map(({ tally, key }) => tally.left(key)))
      if (wait > 0) return { wait: Math.ceil(wait / 1_000) }
      const undos = counts.map(({ tally, key }) => tally.add(key))
      const undo = () => undos.forEach((back) => back())
      return {
        undo,
        right() {
          // all'indirizzo si restituisce solo questo tentativo: gli errori fatti da lì con altri nomi restano
          undo()
          counts[0].tally.clear(counts[0].key)
        },
      }
    },
  }
}

/** L'indirizzo di rete che dà Cloudflare. Di un IPv6 conta la prima metà: chi ne ha una ha miliardi di indirizzi. */
export function networkOf(address: string | null): string {
  // senza, si conta tutto insieme: online arrivano tutti con l'indirizzo, e chi non ce l'ha non deve trovare il conto spento
  if (!address) return 'unknown'
  if (!isIPv6(address)) return address
  const [head, tail] = address.toLowerCase().split('::').map((part) => part.split(':').filter(Boolean))
  const groups = tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':')
}
