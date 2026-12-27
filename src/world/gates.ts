// Le ante delle porte dell'edificio (docs/tecnica/negozio-3d.md, 5.1): si aprono da sole davanti a chi sta per passarci, e si richiudono dietro di
// lui. È solo aspetto: per le regole da una porta si passa sempre. Conti puri.
import type { Motion } from './motion'

/** Quanta strada manca al passaggio quando l'anta comincia ad aprirsi: metri. Se deve aprirsi incontro a chi arriva comincia prima. */
const BEFORE = 1.5, EARLY = 2.6
/** Mezza larghezza di una persona, con i capelli. */
const BODY = 0.26
/** In quanto si apre e si chiude, in secondi: si apre prima che ci arrivi chi cammina, e si chiude senza fretta. */
const OPENS = 0.5, CLOSES = 0.8
/** Di quanto gira ancora per scostarsi del tutto, contando 1 ciò che fa di solito: da 95 gradi a 180, contro il muro. */
const WIDER = 85 / 95
/** Fin dove arriva un'anta che gira, contando il corpo di chi cammina in mezzo; e quanta strada fa mentre lei si apre, a 2,5 metri al secondo. */
const REACH = 1.1, MEANWHILE = OPENS * 2.5

/**
 * Un'anta. `x` e `z`: il mezzo della parte di apertura che chiude; `half`: quanto è larga quella parte, da ogni lato; `hinge` e `long`: il cardine,
 * e quanto arriva lontano da lì; `into`: verso dove gira quando `much` è 1, cioè l'interno.
 */
export interface Gate {
  readonly key: string
  readonly x: number
  readonly z: number
  readonly half: number
  readonly hinge: readonly [x: number, z: number]
  readonly long: number
  readonly into: readonly [x: number, z: number]
}
type Walkers = Pick<Motion, 'rows' | 'isUsed' | 'floor' | 'x' | 'z' | 'untilCrossing' | 'willCross'>
type Side = -1 | 0 | 1

/** `much`: di quanto è aperta, da −1 a 1. `wide`: di quanto è andata oltre, da 0 a 1, fin contro il muro. */
interface Kept { readonly gate: Gate; much: number; wide: number }

/** Parte e si ferma piano. */
const smooth = (part: number): number => part * part * (3 - 2 * part)
const towards = (now: number, wanted: number, most: number): number => now + Math.max(-most, Math.min(most, wanted - now))

export class Gates {
  private all: readonly Kept[] = []

  /** Le ante di questo piano. Una che c'era già resta aperta com'è. */
  set(gates: readonly Gate[]): void {
    const before = new Map(this.all.map((one) => [one.gate.key, one]))
    this.all = gates.map((gate) => { const { much, wide } = before.get(gate.key) ?? { much: 0, wide: 0 }; return { gate, much, wide } })
  }
  /**
   * Com'è adesso un'anta. `much`: di quanto è girata, 1 come dice la porta verso l'interno, −1 lo stesso verso fuori, di più se si sta scostando
   * del tutto. `wide`: quanto si è scostata, da 0 a 1, con lo stesso segno.
   */
  at(index: number): { readonly much: number; readonly wide: number } {
    const { much, wide } = this.all[index], way = Math.sign(much), beyond = smooth(wide)
    return { much: way * (smooth(Math.abs(much)) + beyond * WIDER), wide: way * beyond }
  }

  /** Passa un fotogramma. `moved` riceve ogni anta che si è mossa. */
  update(walkers: Walkers, floor: number, seconds: number, moved: (index: number) => void): void {
    this.all.forEach((one, index) => {
      const { much, wide } = one, wanted = this.wanted(one, walkers, floor)
      // per cambiare parte passa dal chiuso
      one.much = towards(much, wanted.much, seconds / (wanted.much * much >= 0 && wanted.much ? OPENS : CLOSES))
      one.wide = towards(wide, wanted.wide, seconds / (wanted.wide ? OPENS : CLOSES))
      if (one.much !== much || one.wide !== wide) moved(index)
    })
  }

  /** Da che parte dev'essere aperta, 0 se chiusa: quella opposta a chi arriva, se lì non dà addosso a nessuno. E se deve scostarsi del tutto. */
  private wanted({ gate: { x, z, half, hinge: [hingeX, hingeZ], long, into: [intoX, intoZ] }, much, wide }: Kept, walkers: Walkers, floor: number): { much: Side; wide: 0 | 1 } {
    const flat = intoX === 0, now: Side = much > 0 ? 1 : much < 0 ? -1 : 0
    let nearest = EARLY, who = -1, from: Side = 0, crossed = false
    /** Chi c'è dove l'anta gira, da ogni parte. */
    const inside: [out: number[], into: number[]] = [[], []]
    for (let row = 0; row < walkers.rows; row++) {
      if (!walkers.isUsed(row) || walkers.floor(row) !== floor) continue
      const personX = walkers.x[row], personZ = walkers.z[row], away = (personX - x) * intoX + (personZ - z) * intoZ
      if (Math.abs(away) > EARLY || Math.abs(flat ? personX - x : personZ - z) > half + EARLY) continue
      if (Math.hypot(personX - hingeX, personZ - hingeZ) < long + BODY) {
        // chi sta proprio nel passaggio è da tutte e due le parti
        if (away > -BODY) inside[1].push(row)
        if (away < BODY) inside[0].push(row)
      }
      const left = walkers.untilCrossing(row, x, z, half + BODY, flat)
      if (left < nearest) { nearest = left; who = row; from = away > 0 ? 1 : -1 }
      if (now && walkers.willCross(row, hingeX, hingeZ, hingeX + now * intoX * long, hingeZ + now * intoZ * long)) crossed = true
    }
    // finché c'è qualcuno dove è girata resta così: chiudendosi gli darebbe addosso. Chi gira subito dopo la porta la trova già scostata
    if (now && inside[now > 0 ? 1 : 0].length) return { much: now, wide: crossed || wide ? 1 : 0 }
    if (!from) return { much: 0, wide: 0 }
    const away: Side = from > 0 ? -1 : 1, open = Math.max(0, much * from), taken = inside[away > 0 ? 1 : 0].some((row) => row !== who) && !inside[from > 0 ? 1 : 0].length
    // incontro a chi arriva solo se è già così, o se dall'altra parte c'è qualcuno; e solo se fa in tempo ad aprirsi tutta
    if (nearest > REACH + (1 - open) * MEANWHILE && (open || taken)) return { much: from, wide: 0 }
    return { much: nearest < BEFORE ? away : 0, wide: 0 }
  }
}
