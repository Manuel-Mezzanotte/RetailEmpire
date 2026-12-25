'use client'

// Che cosa ricorda il tablet, sezione per sezione, finché la partita resta aperta (SC-14). Non è della partita: non si salva.
import { useSyncExternalStore } from 'react'
import type { CatalogId } from '@/shared/basics'

/** Una categoria di Costruisci (SC-73), con il nome che ha nel catalogo; `all` è «Tutto». */
export type BuildCategory = 'all' | 'shelving' | 'refrigeration' | 'checkouts' | 'stockroom'

export interface Remembered {
  readonly build: {
    readonly category: BuildCategory
    readonly search: string
    /** Il primo riquadro della pagina che si guardava: allargando la finestra in una pagina ne entrano di più, e si resta lì. */
    readonly first: number
    /** L'arredo di cui si sta leggendo la pagina (SC-75); `null` se si vede l'elenco. */
    readonly of: CatalogId | null
  }
}

export interface Memory {
  now(): Remembered
  watch(tell: () => void): () => void
  keep<Section extends keyof Remembered>(section: Section, change: Partial<Remembered[Section]>): void
}

export function createMemory(): Memory {
  let now: Remembered = { build: { category: 'all', search: '', first: 0, of: null } }
  const watchers = new Set<() => void>()
  return {
    now: () => now,
    watch(tell) {
      watchers.add(tell)
      return () => watchers.delete(tell)
    },
    keep(section, change) {
      now = { ...now, [section]: { ...now[section], ...change } }
      for (const tell of watchers) tell()
    },
  }
}

/** Dov'era rimasta una sezione, e come dirle dove si è adesso. */
export function useMemory<Section extends keyof Remembered>(memory: Memory, section: Section): readonly [Remembered[Section], (change: Partial<Remembered[Section]>) => void] {
  const now = useSyncExternalStore(memory.watch, memory.now, memory.now)
  return [now[section], (change) => memory.keep(section, change)]
}
