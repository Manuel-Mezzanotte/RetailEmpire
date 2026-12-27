// Le icone sopra gli arredi con un problema (docs/tecnica/negozio-3d.md, 4.5; AS-103, SC-132): quali si vedono, dove stanno, quale si clicca.
// Quale icona ha un arredo lo dicono le regole. Conti puri: le disegna `icon-cards.ts`.
import type { Id, Slot } from '../shared/basics'
import type { Head } from './above'
import { Aside, above, headOf } from './above'
import type { StandingFurniture } from './furniture'
import type { Icon, ShopCopy } from './shop-copy'
import type { ToScreen } from './signs'

/** Il riquadro di un'icona, la punta che le esce sotto, e quanto la punta sta sopra il suo punto. In punti della pagina, uguali a ogni distanza. */
export const BODY = 36, TAIL = 8
const LIFT = 2
/** Di quanto la punta può piegarsi, dal mezzo del riquadro, per indicare ancora il suo arredo quando il riquadro si scosta. */
const LEAN = 18
/** Quanto fuori dal riquadro si clicca ancora. */
const NEARBY = 3
/** In quanto tempo compare e sparisce, in secondi; e quanto è grande quando comincia. */
const COMES = 0.18, GOES = 0.14, FROM = 0.6

export type Drawn = Exclude<Icon, null>
/** Un'icona da disegnare. `x`, `y`: la punta, sullo schermo; `left`, `top`: l'angolo del riquadro. `size` e `alpha`: 1 quando c'è tutta. */
export interface Placed { readonly icon: Drawn; readonly x: number; readonly y: number; readonly left: number; readonly top: number; readonly size: number; readonly alpha: number }

/** Da dove si guarda. `heads`: le persone ferme; `busy`: gli arredi che adesso hanno sopra il tempo che manca. `high`: quanto è alto un pacco ancora chiuso. */
export interface From { readonly floor: number; readonly calm: boolean; readonly toScreen: ToScreen; readonly scale: number; readonly heads: readonly Head[]; readonly busy: ReadonlySet<Slot>; readonly high: (slot: Slot) => number | undefined }

interface Shown { id: Id; icon: Drawn; shelf: number | undefined; readonly aside: Aside; seen: number; going: boolean }

export class Icons {
  private readonly all = new Map<Slot, Shown>()
  /** Da quella più lontana a quella più vicina: la più vicina sta davanti. */
  placed: readonly Placed[] = []
  private order: readonly { readonly one: Shown; readonly placed: Placed }[] = []
  clear(): void { this.all.clear(); this.placed = this.order = [] }

  /** Passa un fotogramma. Dà `true` finché qualcosa si muove. */
  update(furniture: ShopCopy['furniture'], standing: (slot: Slot) => Pick<StandingFurniture, 'at' | 'look'> | null, seconds: number, { floor, calm, toScreen, scale, heads, busy, high }: From): boolean {
    const { all } = this
    for (const { slot, now, icon, shelf } of furniture.values()) {
      const one = all.get(slot), wanted = icon && !busy.has(slot) ? icon : null
      if (one && one.id !== now.id) all.delete(slot)
      if (wanted) {
        const kept = all.get(slot)
        if (kept) { kept.icon = wanted; kept.shelf = shelf; kept.going = false } else all.set(slot, { id: now.id, icon: wanted, shelf, aside: new Aside(), seen: 0, going: false })
      } else if (one) one.going = true
    }
    let moving = false
    const order: { readonly one: Shown; readonly placed: Placed }[] = []
    for (const [slot, one] of all) {
      const kept = standing(slot)
      one.seen = calm ? Number(!one.going) : Math.min(1, Math.max(0, one.seen + (one.going ? -seconds / GOES : seconds / COMES)))
      // un arredo venduto si porta via la sua icona, e chi guarda un altro piano non la vede
      if (!kept || (one.going && one.seen === 0)) { all.delete(slot); continue }
      if (kept.look.place.floor !== floor) continue
      const { x, y, posts } = above(kept, toScreen, high(slot)), room = { half: BODY / 2, top: y - LIFT - TAIL - BODY, bottom: y - LIFT }
      const { right, up } = one.aside.place(x, room, posts.map((post) => headOf(post, toScreen, scale)), heads, seconds, calm)
      const lean = Math.max(-LEAN, Math.min(LEAN, -right)), left = 1 - one.seen
      order.push({ one, placed: { icon: one.icon, x: x + right + lean, y: y - LIFT - up, left: x + right - BODY / 2, top: room.top - up, size: 1 - (1 - FROM) * left * left, alpha: one.seen } })
      if (one.seen < 1 || one.aside.moving) moving = true
    }
    this.order = order.sort((a, b) => a.placed.y - b.placed.y)
    this.placed = order.map(({ placed }) => placed)
    return moving
  }

  /** L'arredo la cui icona sta sotto un punto dello schermo, con il ripiano se manca la merce: cliccarla è cliccare lui (formati, 11). */
  at(x: number, y: number): { readonly furniture: Id; readonly shelf?: number } | null {
    const one = this.order.findLast(({ one: { going }, placed: { left, top, y: tip } }) => !going && x >= left - NEARBY && x <= left + BODY + NEARBY && y >= top - NEARBY && y <= tip + NEARBY)?.one
    return one ? { furniture: one.id, ...(one.shelf !== undefined && { shelf: one.shelf }) } : null
  }
}
