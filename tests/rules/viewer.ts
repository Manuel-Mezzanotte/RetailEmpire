// Una vista finta: parte da uno stato completo, segue i messaggi e dice se vede ancora ciò che vedrebbe chi arrivasse adesso
// (docs/tecnica/formati.md, 5). La copia del negozio è quella vera, di src/world: così la prova tiene d'accordo le due parti.
import assert from 'node:assert/strict'
import { snapshot, takeFrame, type State } from '../../src/rules'
import type { Cell, Slot } from '../../src/shared/basics'
import { ACTION, readSegments, type Change, type Frame, type Segment } from '../../src/shared/frame'
import { ShopCopy } from '../../src/world/shop-copy'

type Message = Omit<Frame, 'step' | 'pace'>
/** Un tratto con le ore del negozio, in secondi, al posto di quelle contate dal messaggio. */
const dated = (segment: Segment, now: number): Segment => ({ ...segment, start: now / 1_000 + segment.start, end: now / 1_000 + segment.end })
/** A pari istante: prima i cambiamenti, poi i tratti, e chi esce per ultimo, perché il suo posto è suo fino alla fine del messaggio. */
const turn = ({ change }: { readonly change?: Change }): number => (!change ? 1 : change.is === 'leave' ? 2 : 0)
const cellAhead = ({ toX, toZ, floor }: Segment): Cell => ({ col: Math.floor(toX) + 1, row: Math.floor(toZ) + 1, floor })

export class Viewer {
  private shop: ShopCopy
  /** Di ogni posto, l'ultimo tratto arrivato: è quello in corso. */
  private readonly tracts = new Map<Slot, Segment>()
  messages = 0
  /** Il messaggio più pesante, contando i cambiamenti come testo. */
  heaviest = 0

  constructor(private readonly state: State) {
    takeFrame(state)
    const all = snapshot(state)
    this.shop = new ShopCopy({ step: 0, pace: 1, ...all })
    for (const segment of readSegments(all)) this.tracts.set(segment.who, dated(segment, all.now))
  }

  /** Il prossimo messaggio: cambiamenti e tratti insieme, in ordine di istante. */
  next(spare?: ArrayBuffer): Message {
    const message = takeFrame(this.state, spare)
    const tracts = readSegments(message).map((segment) => dated(segment, message.now))
    const events: { at: number; change?: Change; tract?: Segment }[] = [
      ...message.changes.map((change) => ({ at: change.at / 1_000, change })), ...tracts.map((tract) => ({ at: tract.start, tract })),
    ]
    // i tratti arrivano con le ore arrotondate: un decimo di millesimo vale «lo stesso istante»
    events.sort((a, b) => (Math.abs(a.at - b.at) > 1e-4 ? a.at - b.at : turn(a) - turn(b)))
    for (const { change, tract } of events) if (change) this.see(change); else if (tract) this.move(tract)
    this.messages++
    this.heaviest = Math.max(this.heaviest, message.count * 32 + JSON.stringify(message.changes).length)
    return message
  }
  private see(change: Change): void {
    if (change.is === 'enter') assert.ok(!this.shop.people.has(change.who), `il posto ${change.who} è già di qualcuno`)
    assert.ok(this.shop.apply(change), `un cambiamento parla di una cosa che non c'è: ${JSON.stringify(change)}`)
    if (change.is === 'leave') this.tracts.delete(change.who)
  }
  private move(tract: Segment): void {
    const person = this.shop.people.get(tract.who)
    assert.ok(person, `un tratto del posto ${tract.who}, dove non c'è nessuno`)
    this.tracts.set(tract.who, tract)
    if (person.person.kind !== 'owner' || tract.action !== ACTION.walk) return
    // la strada disegnata si accorcia man mano che il proprietario la fa
    const { col, row, floor } = cellAhead(tract)
    const passed = this.shop.path.findIndex((cell) => cell.col === col && cell.row === row && cell.floor === floor)
    this.shop.path = this.shop.path.slice(passed + 1)
  }

  /** Vede ciò che vedrebbe chi aprisse il negozio adesso. */
  same(): void {
    const all = snapshot(this.state)
    assert.deepEqual(this.shop, new ShopCopy({ step: 0, pace: 1, ...all }))
    const now = readSegments(all).map((segment) => dated(segment, all.now)).sort((a, b) => a.who - b.who)
    const followed = [...this.tracts.values()].sort((a, b) => a.who - b.who)
    assert.equal(followed.length, now.length)
    for (const [index, { start, end, ...tract }] of now.entries()) {
      const { start: from, end: to, ...seen } = followed[index]
      assert.deepEqual(seen, tract)
      assert.ok(Math.abs(from - start) < 0.01 && Math.abs(to - end) < 0.01, `il posto ${tract.who}: da ${from} a ${to}, e non da ${start} a ${end}`)
    }
  }
}
