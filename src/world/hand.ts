// Che cosa c'è in mano e dove finirebbe (docs/tecnica/formati.md, 11; negozio-3d.md, 6.3). Che cosa si tiene in mano lo decide la
// pagina: qui non si svuota mai da solo. Calcolo puro.
import type { Cell, Edge, Facing, Id, Place } from '../shared/basics'
import type { Change } from '../shared/frame'
import type { Reason, Reply } from '../shared/reasons'
import type { Held } from '../shared/world'
import { edgeKey } from './grid'
import type { Verdict } from './placing'

/** Una sagoma: che cosa, e dove. */
export interface Ghost { readonly what: Held; readonly at: Place | Edge }

/** Quanto può tardare ciò che le regole hanno accettato, in secondi. Oltre, la sua sagoma si toglie lo stesso. */
const LONGEST_WAIT = 3

export class Hand {
  what: Held | null = null
  /** Dove finirebbe adesso; `null` se il puntatore è fuori dalla tela. */
  at: Place | Edge | null = null
  verdict: Verdict = { why: null }
  /** Le regole non hanno ancora risposto a questo posto: fino ad allora un altro clic non conta (CO-42). */
  asked: Ghost | null = null
  /** Ciò che le regole hanno accettato e che non si vede ancora. */
  readonly accepted: { readonly ghost: Ghost; readonly made: Id | undefined; left: number }[] = []

  private facing: Facing = 2
  /** Il muro a cui dà le spalle, detto da dove guarda chi gli sta contro; `null` se il puntatore non indica un muro. */
  private against: Facing | null = null
  /** L'ultimo no delle regole, finché la sagoma non si muove. */
  private refused: Reason | null = null

  /** `facing`: da che parte guarda una cosa appena presa. Chi tiene in mano la stessa cosa la tiene girata come prima (CO-22). */
  hold(what: Held | null, facing: Facing): void {
    const same = what && this.what && 'model' in what && 'model' in this.what && what.model === this.what.model && what.moving === this.what.moving
    if (!same) { this.facing = facing; this.against = null }
    this.what = what
    this.at = null
    this.refused = null
    this.verdict = { why: null }
  }

  /**
   * Da che parte guarderebbe contro un muro. Chi ha le spalle ci si gira da solo (CO-40); se poi lo si gira con R, resta come si vuole finché il
   * muro guarda da quella parte.
   */
  facingBy(away: Facing, back: boolean): Facing { return back && away !== this.against ? away : this.facing }

  /**
   * Il puntatore indica un'altra casella, un altro bordo, o un muro: allora il posto è già tutto deciso, e `against` dice contro quale. `true` se
   * la sagoma si è mossa.
   */
  point(target: Cell | Edge | Place | null, against: Facing | null = null): boolean {
    if (!this.what || this.asked) return false
    this.against = against
    if (target && 'facing' in target) this.facing = target.facing
    const at = !target ? null : 'side' in target ? target : { col: target.col, row: target.row, floor: target.floor, facing: this.facing }
    if (samePlace(at, this.at)) return false
    this.at = at
    this.refused = null
    return true
  }

  /** Il tasto R: un quarto di giro in senso orario; la casella sotto il puntatore resta ferma (CO-04). */
  turn(): boolean {
    if (!this.what || !('model' in this.what) || this.asked) return false
    this.facing = ((this.facing + 1) % 4) as Facing
    this.refused = null
    if (this.at && 'facing' in this.at) this.at = { ...this.at, facing: this.facing }
    return true
  }

  /** Che cosa dicono le regole del posto. Un no appena ricevuto vale più del nostro controllo. */
  judged(verdict: Verdict): void { this.verdict = this.refused ? { ...verdict, why: this.refused } : verdict }

  /** Un clic. Ciò che si chiede alle regole, o `null` se il posto non va bene o se si aspetta ancora l'altra risposta. */
  ask(): Ghost | null {
    if (!this.what || !this.at || this.asked || this.verdict.why) return null
    this.asked = { what: this.what, at: this.at }
    return this.asked
  }

  /** La risposta. Se non si aspettava niente era per altro, come «Applica». */
  answer(reply: Reply): void {
    if (!this.asked) return
    const ghost = this.asked
    this.asked = null
    if (reply.ok) this.accepted.push({ ghost, made: reply.made, left: LONGEST_WAIT })
    else {
      this.refused = reply.why
      this.verdict = { ...this.verdict, why: reply.why }
    }
  }

  /** La cosa vera è arrivata: la sua sagoma non serve più. */
  arrived(change: Change): void {
    if (change.is !== 'furniture' && change.is !== 'structure') return
    for (let i = this.accepted.length - 1; i >= 0; i--) {
      const { ghost: { what }, made } = this.accepted[i]
      const mine = change.is === 'structure' ? 'piece' in what : 'model' in what && change.now?.id === (what.moving ?? made)
      if (mine) this.accepted.splice(i, 1)
    }
  }

  /** `true`: una sagoma ha aspettato abbastanza, e non c'è più. */
  tick(seconds: number): boolean {
    const before = this.accepted.length
    for (let i = before - 1; i >= 0; i--) if ((this.accepted[i].left -= seconds) <= 0) this.accepted.splice(i, 1)
    return this.accepted.length < before
  }
}

export function samePlace(a: Place | Edge | null, b: Place | Edge | null): boolean {
  if (!a || !b) return a === b
  if ('side' in a) return 'side' in b && edgeKey(a) === edgeKey(b)
  return 'facing' in b && a.col === b.col && a.row === b.row && a.floor === b.floor && a.facing === b.facing
}
