// Un controllo del catalogo. La sua frase è quella dell'elenco in fondo a docs/CATALOGO.md: i due elenchi devono essere uguali.
import { LINE, type AnyRow, type FileName } from './csv'
import type { Problem } from './problems'
import type { Documents, View } from './view'

export const GROUPS = ['Formato', 'Arredi', 'Capienze', 'Prodotti', 'Materiali', 'Ruoli', 'Struttura', 'Albero', 'Fasi', 'Documento'] as const

interface Said { readonly group: (typeof GROUPS)[number]; readonly says: string }
/** Guarda solo gli otto file. */
export interface FileCheck extends Said { readonly find: (view: View) => Iterable<Problem> }
/** Guarda anche la guida, i capitoli o CATALOGO.md. Dentro Docker non ci sono, e il controllo si salta (docs/TECNICA.md, 4). */
export interface DocumentCheck extends Said { readonly compare: (view: View, documents: Documents, all: readonly Check[]) => Iterable<Problem> }
export type Check = FileCheck | DocumentCheck

/** Una cosa che non va in una voce, e in quale colonna. */
export const at = (file: FileName, row: object, column: string | undefined, text: string): Problem =>
  ({ file: `${file}.csv`, line: (row as AnyRow)[LINE], column, text })
/** Una cosa che non va in CATALOGO.md. */
export const inPage = (text: string, line?: number): Problem => ({ file: 'CATALOGO.md', line, text })

/** Il codice di una regola di un capitolo: `CL-12`, `ME-E15`. Quelle del catalogo stesso no. */
export const RULE = /\b(?:PA|CO|ME|CL|SO|SQ|SV|SC|AS)-E?\d+\b/
export const RULES = new RegExp(RULE.source, 'g')
/** Una nota che dice dove è scritto ciò che racconta: una regola, o un capitolo. */
export const SAYS_WHERE = new RegExp(`${RULE.source}|cap\\. \\d`)

/** Ciò che c'è da una parte sola. */
export function difference<T>(a: Iterable<T>, b: Iterable<T>): { readonly onlyA: T[]; readonly onlyB: T[] } {
  const [inA, inB] = [new Set(a), new Set(b)]
  return { onlyA: [...inA].filter((x) => !inB.has(x)), onlyB: [...inB].filter((x) => !inA.has(x)) }
}
export const sameSet = <T>(a: Iterable<T>, b: Iterable<T>): boolean => {
  const { onlyA, onlyB } = difference(a, b)
  return onlyA.length + onlyB.length === 0
}
/** Quante volte c'è ogni cosa. */
export function tally<T>(things: Iterable<T>): Map<T, number> {
  const counts = new Map<T, number>()
  for (const thing of things) counts.set(thing, (counts.get(thing) ?? 0) + 1)
  return counts
}
export const sum = (numbers: Iterable<number>): number => [...numbers].reduce((total, number) => total + number, 0)
