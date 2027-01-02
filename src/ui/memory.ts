'use client'

// Che cosa ricorda il tablet, sezione per sezione, finché la partita resta aperta (SC-14). Non è della partita: non si salva.
import { useSyncExternalStore } from 'react'
import type { CatalogId, Id } from '@/shared/basics'
import type { OrderLine } from '@/shared/commands'
import type { Point } from './parts/scroller'

/** Una categoria di Costruisci (SC-73), con il nome che ha nel catalogo; `all` è «Tutto», cioè tutti gli arredi, e `structures` i pezzi di muro. In `decor` ci sono anche le luci. */
export type BuildCategory = 'all' | (typeof BUILD_CATEGORIES)[number]
/** Quelle con un nome, da sinistra. */
export const BUILD_CATEGORIES = ['shelving', 'refrigeration', 'produce', 'checkouts', 'customerServices', 'stockroom', 'decor', 'outdoor', 'structures'] as const
/** Una pagina di «Prodotti». `cart` e `sent` stanno dentro «Ordina», al posto dei riquadri (SC-78, SC-79); `racks` è «Magazzino», scaffale per scaffale (SC-81); `of`: quella di un prodotto (SC-84). */
export type ProductsPage = 'order' | 'cart' | 'sent' | 'stockroom' | 'racks' | 'prices' | { readonly of: CatalogId }

/** Le pagine di «Impostazioni» (SC-150), nel loro ordine: «Partita», «Gioco», «Suoni», «Comandi», «Account». */
export const SETTINGS_PAGES = ['game', 'general', 'sounds', 'controls', 'account'] as const
export type SettingsPage = (typeof SETTINGS_PAGES)[number]

export interface Remembered {
  readonly build: {
    readonly category: BuildCategory
    readonly search: string
    /** Il primo riquadro della pagina che si guardava: allargando la finestra in una pagina ne entrano di più, e si resta lì. */
    readonly first: number
    /** L'arredo di cui si sta leggendo la pagina (SC-75); `null` se si vede l'elenco. */
    readonly of: CatalogId | null
  }
  readonly products: {
    readonly page: ProductsPage
    /** La voce a sinistra: un reparto, o `supplies`. `null`: la prima. */
    readonly group: string | null
    readonly search: string
    readonly first: number
    /** La riga di «Prezzi» in cui si arriva con «Portami lì» (SC-161); `null` appena la si è scelta. */
    readonly price: CatalogId | null
    /** I moduli scelti fra gli scaffali del retro, e di quale scaffale. `null`: il primo, tutto intero. */
    readonly modules: { readonly rack: Id; readonly shelves: readonly number[] } | null
    /** Il prodotto a cui si sta assegnando un modulo (SC-224): ogni modulo libero ha «Metti qui». `null`: gli scaffali si guardano e basta. */
    readonly assign: CatalogId | null
  }
  readonly finance: {
    readonly page: 'account' | 'ledger'
    /** Il giorno del conto che si guarda (SC-86). `null` è oggi: passata la mezzanotte si vede già il giorno nuovo. */
    readonly day: number | null
    /** Il reparto che si guarda nel registro, o `supplies` (SC-89). `null` è tutto. */
    readonly show: string | null
  }
  /** Le impostazioni. L'ingranaggio riparte da «Partita» (SC-150). */
  readonly settings: { readonly page: SettingsPage }
  readonly manual: {
    /** La voce che si legge. La prima volta è «Primi passi» (SC-157). */
    readonly entry: string
    readonly search: string
    /** L'arredo di cui si aveva davanti la scheda: quale voce gli va bene si sa quando arriva la sua pagina. */
    readonly of: Id | null
  }
  /** Ciò che si sta per ordinare: un prodotto per riga, nell'ordine in cui è entrato (ME-32). Resta anche a tablet chiuso, finché non si paga. */
  readonly cart: { readonly lines: readonly OrderLine[] }
}

export interface Memory {
  now(): Remembered
  watch(tell: () => void): () => void
  keep<Section extends keyof Remembered>(section: Section, change: Partial<Remembered[Section]>): void
  /** Fin dove si era scesi in un elenco che scorre. Cambia a ogni scatto della rotella, e nessuno si ridisegna. */
  point(list: string): Point
}

export function createMemory(): Memory {
  let now: Remembered = {
    build: { category: 'all', search: '', first: 0, of: null },
    products: { page: 'order', group: null, search: '', first: 0, modules: null, assign: null, price: null },
    finance: { page: 'account', day: null, show: null },
    settings: { page: 'game' },
    manual: { entry: 'first-steps', search: '', of: null },
    cart: { lines: [] },
  }
  const watchers = new Set<() => void>(), points = new Map<string, Point>()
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
    point(list) {
      const point = points.get(list) ?? { top: 0 }
      points.set(list, point)
      return point
    },
  }
}

/** Dov'era rimasta una sezione, e come dirle dove si è adesso. */
export function useMemory<Section extends keyof Remembered>(memory: Memory, section: Section): readonly [Remembered[Section], (change: Partial<Remembered[Section]>) => void] {
  const now = useSyncExternalStore(memory.watch, memory.now, memory.now)
  return [now[section], (change) => memory.keep(section, change)]
}
