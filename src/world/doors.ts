// Le ante degli arredi (docs/tecnica/negozio-3d.md, 7.5): ognuna è aperta quanto serve a chi la usa di più, così nessuno la chiude in faccia
// a un altro; quando nessuno la usa più, si chiude da sola. Calcolo puro.
import type { Slot } from '../shared/basics'

/** In quanto si chiude da sola un’anta tutta aperta, in secondi: senza fretta anche lei (decisione 65). */
const CLOSES = 0.7

interface Door { readonly slot: Slot; readonly part: number; much: number; wanted: number }

export class Doors {
  private readonly all = new Map<string, Door>()

  /** Chi la usa la vuole aperta così, da 0 a 1: da dire a ogni fotogramma. */
  want(slot: Slot, part: number, much: number): void {
    const key = `${slot}:${part}`, door = this.all.get(key)
    if (door) door.wanted = Math.max(door.wanted, much)
    else this.all.set(key, { slot, part, much: 0, wanted: much })
  }
  /** Un fotogramma: `open` riceve ogni anta che si muove, e `opens` quella che era chiusa e comincia ad aprirsi. */
  update(seconds: number, open: (slot: Slot, part: number, much: number) => void, opens: (slot: Slot) => void): void {
    for (const [key, door] of this.all) {
      const much = Math.max(door.wanted, door.much - seconds / CLOSES)
      if (!door.much && much) opens(door.slot)
      if (much !== door.much) { door.much = much; open(door.slot, door.part, much) }
      if (much <= 0) this.all.delete(key)
      door.wanted = 0
    }
  }
}
