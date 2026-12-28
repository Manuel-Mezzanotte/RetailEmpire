// Quali avvisi passano sotto la campana appena arrivano, e per quanto (SC-129). Senza React: qui ci sono solo i tempi, quelli veri di chi
// guarda. Chi disegna la riga la legge con `useSyncExternalStore`, e dice quando il suo posto è libero.
import type { Notice } from '@/shared/notices'
import type { Sounds } from '@/shared/sounds'

/** Per quanto si legge; e per quanto, appena comparsa, un clic non è per lei. In millesimi di secondo veri. */
const READ = 5_000, NOT_YET = 500

export interface Line {
  /** Quelli che dice, dal più grave: il primo per intero, degli altri quanti sono. */
  readonly notices: readonly Notice[]
  /** `waiting`: ha il suo posto ma non si vede ancora; `new`: si vede, ma un clic già partito arriva a ciò che ha sotto; `ready`: si clicca. */
  readonly is: 'waiting' | 'new' | 'ready'
}

export interface Arrivals {
  now(): Line | null
  watch(tell: () => void): () => void
  /** Quelli appena arrivati, come li dice la campana. Ognuno passa una volta sola. */
  hear(fresh: readonly Notice[]): void
  /** Il suo posto è libero: si vede, e i cinque secondi cominciano. */
  show(): void
  /** Si è già andati dove porta: non serve più. */
  close(): void
}

/** Un avviso che torna da leggere è un'altra volta nuovo: gli cambia l'ora, o il livello (SC-126). */
const keyOf = ({ id, since, level }: Notice): string => `${id} ${since} ${level}`

export function createArrivals(sounds: Pick<Sounds, 'play'>): Arrivals {
  const told = new Set<string>(), rung = new Set<string>(), watchers = new Set<() => void>()
  let fresh: readonly Notice[] = [], line: Line | null = null, timers: readonly ReturnType<typeof setTimeout>[] = []

  function set(next: Line | null): void {
    line = next
    for (const tell of watchers) tell()
  }
  /** Tocca a quelli che nessuno ha ancora detto. */
  function next(): void {
    const notices = fresh.filter((notice) => !told.has(keyOf(notice)))
    if (notices.length > 0 || line) set(notices.length > 0 ? { notices, is: 'waiting' } : null)
  }
  function close(): void {
    for (const timer of timers) clearTimeout(timer)
    timers = []
    for (const notice of line?.notices ?? []) told.add(keyOf(notice))
    next()
  }

  return {
    now: () => line,
    watch(tell) {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    hear(now) {
      // ognuno suona una volta sola, appena arriva, anche se la sua riga aspetta. Quanti se ne sentono insieme lo decidono i suoni (AS-115)
      for (const notice of now) {
        if (notice.level === 'info' || rung.has(keyOf(notice))) continue
        rung.add(keyOf(notice))
        sounds.play(notice.level)
      }
      fresh = now
      if (!line || line.is === 'waiting') return next()
      // ciò che si sta leggendo non cambia sotto gli occhi: chi arriva adesso aspetta la riga dopo. Chi intanto si è risolto se ne va
      const said = new Set(line.notices.map(keyOf)), notices = now.filter((notice) => said.has(keyOf(notice)))
      if (notices.length === 0) return close()
      set({ ...line, notices })
    },
    show() {
      if (line?.is !== 'waiting') return
      set({ ...line, is: 'new' })
      timers = [setTimeout(() => { if (line) set({ ...line, is: 'ready' }) }, NOT_YET), setTimeout(close, READ)]
    },
    close,
  }
}
