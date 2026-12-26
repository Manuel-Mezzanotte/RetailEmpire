// Quanto può chiedere un account (docs/tecnica/salvataggi.md, 7). I conti stanno in memoria: il sito è uno solo.
import { Refused } from '../http'

const MB = 1_048_576, MINUTE = 60_000, DAY = 86_400_000
/** Quanto può scrivere un account, e in quanto tempo. */
const MOST = [{ bytes: 15 * MB, within: MINUTE }, { bytes: 1_024 * MB, within: DAY }]
/** Quante richieste pesanti alla volta: ognuna tiene in memoria una partita intera. */
const PER_PLAYER = 2, IN_ALL = 8
/** Di quanti account si tiene il conto, prima di togliere quelli scaduti. */
const REMEMBERED = 1_000

export interface Budget {
  /** Conta altri byte da scrivere. Se sono troppi rifiuta, e dice fra quanto si può. */
  spend(player: string, bytes: number): void
}
/** Conta ciò che il sito scrive, non ciò che riceve: copiare uno slot è una richiesta di pochi byte. */
export function createBudget(now: () => number): Budget {
  const written = new Map<string, { readonly since: number; bytes: number }[]>()
  return {
    spend(player, bytes) {
      if (written.size > REMEMBERED) for (const [one, [, day]] of written) if (now() - day.since >= DAY) written.delete(one)
      const mine = MOST.map(({ within }, i) => {
        const before = written.get(player)?.[i]
        return before && now() - before.since < within ? before : { since: now(), bytes: 0 }
      })
      const full = mine.flatMap((so, i) => (so.bytes + bytes > MOST[i].bytes ? so.since + MOST[i].within - now() : []))
      if (full.length > 0) throw new Refused({ code: 'TOO_MANY_REQUESTS' }, Math.ceil(Math.max(...full) / 1_000))
      for (const so of mine) so.bytes += bytes
      written.set(player, mine)
    },
  }
}

/** Fa una richiesta pesante, se non ce ne sono già troppe. Chi arriva di troppo riprova fra poco: la sua copia intanto aspetta nel browser. */
export function createHeavy(): <Result>(player: string, work: () => Promise<Result>) => Promise<Result> {
  const running = new Map<string, number>()
  let all = 0
  return async (player, work) => {
    const mine = running.get(player) ?? 0
    if (mine >= PER_PLAYER || all >= IN_ALL) throw new Refused({ code: 'BUSY' }, 2)
    running.set(player, mine + 1)
    all += 1
    try {
      return await work()
    } finally {
      all -= 1
      const left = (running.get(player) ?? 1) - 1
      if (left > 0) running.set(player, left)
      else running.delete(player)
    }
  }
}
