// Chi abita intorno (CL-01…09): 10.948 gruppi, sempre gli stessi. Di un gruppo basta il numero, da 0: zona e profilo vengono dal suo posto
// nella tabella di CL-08, aspetto e carattere anche dal seme. Niente di ciò si salva (docs/tecnica/regole.md, 3 e 4).
import { GROUPS, PATIENCE_SPREAD, PERCENT, PROFILE_NUMBERS, REACTIONS, WHOLE, ZONES, type BornProfile } from '../../catalog'
import type { Time } from '../../shared/basics'
import { STREAM, pick, roll, type Stream } from '../../shared/dice'
import type { Visit } from '../money/accept'
import { weighted } from '../numbers/weighted'

/** Una fetta del quartiere: i gruppi da `from` a `until`, escluso, hanno tutti questo profilo e abitano tutti in questa zona, che si conta da 0. */
export interface Share { readonly profile: BornProfile; readonly zone: number; readonly from: number; readonly until: number }
/** Le fette, in ordine di numero: una riga della tabella dopo l'altra (CL-08). */
export const SHARES: readonly Share[] = (() => {
  let until = 0
  return GROUPS.flatMap(([profile, inEachZone]) => ZONES.map((_, zone): Share => ({ profile, zone, from: until, until: until += inEachZone[zone] })))
})()
/** Quanti gruppi ci sono in tutto: il più alto ha un numero in meno (CL-02). */
export const NEIGHBOURS = SHARES[SHARES.length - 1].until

/** Che cosa cerca e da dove viene. Di un numero che non è di nessuno chiederlo è un difetto. */
export function homeOf(group: number): Share {
  const home = SHARES.find(({ from, until }) => group >= from && group < until)
  if (!home) throw new Error(`quartiere: il gruppo ${group} non c'è, sono ${NEIGHBOURS}`)
  return home
}
/** Il numero da cui la vista ricava viso, capelli e vestiti: un gruppo ha sempre lo stesso (AS-82). */
export const lookOf = (seed: number, group: number): number => roll(seed, STREAM.look, group)

/** Ciò che distingue due gruppi dello stesso profilo, per tutta la partita (CL-09). Quanto spesso vota arriva con i voti (CL-116). */
export interface Character { readonly patience: Time; readonly leavesAll: boolean; readonly takesSimilar: boolean; readonly buysOnImpulse: boolean }
export function characterOf(seed: number, group: number): Character {
  const { profile } = homeOf(group), { patience } = PROFILE_NUMBERS[profile], { leavesAll, takesSimilar, buysOnImpulse } = REACTIONS[profile]
  const is = (outOf100: number, stream: Stream): boolean => pick(WHOLE, seed, stream, group) < outOf100 * PERCENT
  // da un quinto in meno a un quinto in più, estremi compresi
  const spread = pick(2 * PATIENCE_SPREAD + 1, seed, STREAM.patience, group) - PATIENCE_SPREAD
  return {
    patience: Math.round((patience * (WHOLE + spread)) / WHOLE),
    leavesAll: is(leavesAll, STREAM.leavesAll), takesSimilar: is(takesSimilar, STREAM.takesSimilar), buysOnImpulse: is(buysOnImpulse, STREAM.buysOnImpulse),
  }
}
/** In quanti sono a quella visita (CL-05): chi guida la spesa, e chi è con lui. */
export const peopleOf = (seed: number, { group, day }: Visit): number => 1 + weighted(PROFILE_NUMBERS[homeOf(group).profile].people, seed, STREAM.people, group, day)
