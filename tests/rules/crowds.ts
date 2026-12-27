// Una bottega a caso, con i clienti veri dentro, e un giocatore che ci mette le mani a ogni ora: cambia i prodotti, porta la merce, sposta e
// vende arredi davanti a chi compra, apre, chiude, lascia la cassa. A ogni istante la guarda `crowd-watcher.ts`.
import assert from 'node:assert/strict'
import { advance, apply, check, pack, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { billOf } from '../../src/rules/goods/order'
import type { FurnitureState } from '../../src/rules/state'
import { lot, type CatalogId, type Facing, type Id } from '../../src/shared/basics'
import type { Command, Opening, OwnerWork } from '../../src/shared/commands'
import { BAGS, CHECKOUT, MODELS, PRODUCTS, fitsIn } from './by-hand'
import { CrowdWatcher } from './crowd-watcher'
import { dice } from './random-game'
import { newShop } from './shop'

const FOOD = Object.keys(PRODUCTS).filter((product) => product !== BAGS), SHELVES = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door']
const RACKS = ['storage-rack-small', 'cold-storage-rack']
/** Lo stato salvato e riaperto, com'è quando torna dal sito. */
export const reopened = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
/** Una bottega già montata, con la merce sui ripiani, chiusa e alle 07:00; i codici sono nell'ordine dei pezzi. Le caselle si contano dal lotto. */
export type Piece = readonly [model: CatalogId, col: number, row: number, facing: Facing, ...goods: readonly (readonly [product: CatalogId, units: number])[]]
export function furnishedShop(seed: number, ...pieces: readonly Piece[]): { readonly state: State; readonly ids: readonly Id[] } {
  const state = newShop({ seed, shop: 'Bottega di prova' })
  applyDev(state, { do: 'dev.money', more: 3_000_000 })
  return { state, ids: pieces.map(([model, col, row, facing, ...goods]) => {
    const reply = applyDev(state, { do: 'dev.furniture', model, place: { ...lot(col, row), facing }, goods: goods.map(([product, units]) => ({ product, units })) })
    return reply.ok && reply.made !== undefined ? reply.made : assert.fail(`${model}: ${JSON.stringify(reply)}`)
  }) }
}
const written = (state: State): string => JSON.stringify(pack(state))

export class Crowd {
  readonly state: State
  readonly watcher: CrowdWatcher
  /** Quante volte ogni comando è riuscito, e quante no. */
  readonly tried = new Map<string, number>()
  private readonly upTo: (n: number) => number
  private last = ''

  constructor(readonly seed: number) {
    this.upTo = dice(seed)
    this.state = newShop({ seed: seed * 7_919 + 3 })
    applyDev(this.state, { do: 'dev.money', more: 3_000_000 })
    const { upTo } = this
    this.furnish(CHECKOUT)
    if (upTo(2) === 0) this.furnish(CHECKOUT)
    if (upTo(4) === 0) this.furnish(CHECKOUT)
    for (let left = 1 + upTo(7); left > 0; left--) this.furnish(SHELVES[upTo(SHELVES.length)])
    for (let left = upTo(3); left > 0; left--) this.furnish(RACKS[upTo(RACKS.length)])
    this.watcher = new CrowdWatcher(this.state, `bottega ${seed}`)
  }

  private one<T>(all: readonly T[]): T { return all[this.upTo(all.length)] }
  private place(model: CatalogId): { col: number; row: number; floor: 0; facing: Facing } {
    const back = RACKS.includes(model), { upTo } = this
    return { ...lot(back ? 14 + upTo(7) : 2 + upTo(12), 2 + upTo(back ? 5 : 10)), floor: 0, facing: upTo(4) as Facing }
  }
  private furnish(model: CatalogId): void {
    const { upTo } = this, only = this.one(FOOD.filter((product) => fitsIn(model, product) > 0).concat(model === CHECKOUT ? BAGS : []))
    for (let tries = 0; tries < 30; tries++) {
      const goods = Array.from({ length: MODELS[model].shelves }, () => {
        const product = model === CHECKOUT || upTo(3) === 0 ? only : this.one(FOOD.filter((one) => fitsIn(model, one) > 0))
        // le buste, qualche volta, stanno per finire
        return { product, units: model === CHECKOUT ? this.one([3, 20, 200, 500]) : upTo(3) === 0 ? 0 : 1 + upTo(Math.min(fitsIn(model, product), 24)) }
      })
      if (applyDev(this.state, { do: 'dev.furniture', model, place: this.place(model), goods }).ok) return
    }
  }

  give(command: Command): boolean {
    this.last = JSON.stringify(command)
    const reply = apply(this.state, command), name = command.do === 'owner.work' ? command.work.kind : command.do
    this.watcher.did(command, reply)
    this.tried.set(`${name}${reply.ok ? '' : ' no'}`, (this.tried.get(`${name}${reply.ok ? '' : ' no'}`) ?? 0) + 1)
    return reply.ok
  }
  private work(work: OwnerWork): boolean { return this.give({ do: 'owner.work', work }) }
  serve(): boolean {
    const tills = this.state.furniture.filter(({ model, state }) => model === CHECKOUT && state === 'ready')
    return tills.length > 0 && this.work({ kind: 'serve', station: this.one(tills).id })
  }

  /** Una mossa del giocatore. */
  move(): void {
    const { state, upTo } = this, mine = state.furniture.filter(({ model }) => model in MODELS), piece = this.one(mine), shelves = piece?.shelves.map((_, i) => i + 1) ?? []
    const at = (one: FurnitureState): Id => one.id
    switch (upTo(16)) {
      case 0: case 1: case 2: case 3: this.serve(); break
      case 4: if (piece) this.work({ kind: 'restock', furniture: at(piece), shelves }); break
      case 5: if (piece) this.work({ kind: 'takeBack', furniture: at(piece), shelves: [this.one(shelves)] }); break
      case 6: this.work(this.one<OwnerWork>([{ kind: 'store' }, { kind: 'putBack' }, { kind: 'restockProduct', product: this.one([...FOOD, BAGS]) }])); break
      case 7: { const parcel = mine.find(({ state: stage }) => stage === 'parcel'); if (parcel) this.work({ kind: 'build', furniture: at(parcel) }); break }
      case 8: this.give({ do: 'owner.go', to: lot(1 + upTo(22), 1 + upTo(18)) }); break
      case 9: if (piece) this.give({ do: 'shelf.assign', furniture: at(piece), shelves: upTo(2) === 0 ? shelves : [this.one(shelves)], product: upTo(8) === 0 ? null : this.one(FOOD) }); break
      case 10: { const lines = [{ product: this.one([...FOOD, BAGS, BAGS]), crates: 1 + upTo(2) }]; this.give({ do: 'goods.order', lines, cost: billOf(lines).total }); break }
      case 11: { const model = this.one([...SHELVES, CHECKOUT, ...RACKS]); this.give({ do: 'furniture.buy', model, place: this.place(model), cost: MODELS[model].price }); break }
      case 12: case 13: for (let tries = 0; piece && tries < 12 && !this.give({ do: 'furniture.move', furniture: at(piece), place: this.place(piece.model) }); tries++); break
      case 14: if (piece && upTo(3) === 0) this.give({ do: 'furniture.sell', furniture: at(piece), value: MODELS[piece.model].resale }); break
      default: this.doors()
    }
  }
  /** Le porte del negozio: si apre, si chiude, si cambia l'orario. */
  private doors(): void {
    const { state, upTo } = this, isOpen = state.shop.state === 'open'
    if (upTo(3) > 0) { this.give({ do: isOpen && upTo(2) === 0 ? 'shop.close' : 'shop.open' }); return }
    const day = (): Opening[] => this.one<Opening[]>([[], [{ from: 480, to: 1_200 }], [{ from: 480, to: 1_200 }], [{ from: 0, to: 1_440 }], [{ from: 420, to: 780 }, { from: 900, to: 1_320 }], [{ from: 1_080, to: 1_440 }], [{ from: 0, to: 330 }]])
    const same = day()
    this.give({ do: 'shop.hours', week: Array.from({ length: 7 }, () => (upTo(2) === 0 ? same : day())) })
  }

  /** Va avanti per tante ore, con una mossa ogni tanto; ogni tanto si salva, si riapre, e per un po' le due partite devono fare le stesse cose. */
  play(hours: number, often: number): void {
    const { state, watcher, upTo } = this, end = state.now + hours * 60_000
    try {
      while (state.now < end) {
        const copy = upTo(6) === 0 ? reopened(state) : null, minutes = Math.min((1 + upTo(often * 1_000)) / 1_000, (end - state.now) / 1_000)
        watcher.pass(minutes)
        if (copy) this.sameAs(copy)
        assert.deepEqual(check(state), [])
        if (state.now < end) this.move()
      }
    } catch (error) {
      if (error instanceof Error) error.message = `bottega ${this.seed}, dopo ${this.last}: ${error.message}`
      throw error
    }
  }
  /** La copia riaperta, arrivata alla stessa ora in un colpo solo, è uguale. */
  private sameAs(copy: State): void {
    advance(copy, this.state.now)
    if (written(copy) !== written(this.state)) assert.deepEqual(pack(copy), pack(this.state), 'riaperta, non fa le stesse cose')
    this.watcher.seen.set('salvata e riaperta', (this.watcher.seen.get('salvata e riaperta') ?? 0) + 1)
  }
}
