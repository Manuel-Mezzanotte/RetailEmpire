// La copia del negozio che tiene la vista: nasce dallo stato completo e segue i cambiamenti (docs/tecnica/formati.md, 4 e 5).
// Calcolo puro. Ciò che arriva non si modifica mai: qui dentro si cambia solo la nostra copia.
import { EXTRA_CRATE } from '../catalog'
import type { CatalogId, Cell, Cents, Slot, Tint } from '../shared/basics'
import { cellNumber } from '../shared/basics'
import { NONE } from '../shared/frame'
import type { Change, DockCrate, FurnitureLook, Holding, PersonLook, StructureLook } from '../shared/frame'
import type { Snapshot } from '../shared/snapshot'
import { onGrid } from './grid'

export type Icon = Snapshot['furniture'][number]['icon']
export type Face = Snapshot['people'][number]['face']

export interface ShownFurniture { readonly slot: Slot; now: FurnitureLook; icon: Icon; shelf: number | undefined }
export interface ShownPerson { readonly who: Slot; readonly person: PersonLook; holds: Holding | null; face: Face; hurry: boolean }

/** Un posto dello scarico senza collo. */
const EMPTY = { product: null, units: 0 }

export class ShopCopy {
  name: string
  readonly symbol: number
  readonly sign: CatalogId
  main: Tint
  second: Tint
  state: Snapshot['shop']['state']
  balance: Cents
  structure: StructureLook
  readonly furniture = new Map<Slot, ShownFurniture>()
  readonly prices = new Map<CatalogId, Cents>()
  dock: readonly (DockCrate | null)[]
  cargo: readonly DockCrate[]
  readonly people = new Map<Slot, ShownPerson>()
  /** La strada del proprietario, con i numeri delle caselle; vuota se è fermo (AS-88). */
  path: Uint16Array

  constructor(all: Snapshot) {
    this.name = all.shop.name
    this.symbol = all.shop.symbol
    this.sign = all.shop.sign
    this.main = all.shop.main
    this.second = all.shop.second
    this.state = all.shop.state
    this.balance = all.balance
    this.structure = all.structure
    for (const { slot, now, icon, shelf } of all.furniture) this.furniture.set(slot, { slot, now, icon, shelf })
    for (const product of Object.keys(all.prices)) this.prices.set(product, all.prices[product])
    this.dock = all.dock
    this.cargo = all.cargo
    for (const { who, person, holds, face, hurry } of all.people) this.people.set(who, { who, person, holds, face, hurry })
    this.path = all.path
  }

  /** Un cambiamento, nell'istante in cui si deve vedere. `false`: parla di una cosa che qui non c'è, quindi un messaggio si è perso. */
  apply(change: Change): boolean {
    switch (change.is) {
      case 'enter':
        if ('vehicle' in change) return true                     // non ancora
        // con che faccia si entra non lo dice nessun messaggio: tranquilla, finché non arriva un `mood`
        this.people.set(change.who, { who: change.who, person: change.person, holds: null, face: 'calm', hurry: false })
        return true
      case 'leave':
        // il camion non ha un `enter`: se ne va e basta
        this.people.delete(change.who)
        return true
      case 'hands': {
        const person = this.people.get(change.who)
        if (!person) return false
        person.holds = change.holds
        return true
      }
      case 'mood': {
        const person = this.people.get(change.who)
        if (!person) return false
        person.face = change.face
        person.hurry = change.hurry
        return true
      }
      case 'path':
        this.path = change.cells
        return true
      case 'furniture': {
        if (!change.now) return this.furniture.delete(change.slot)
        const shown = this.furniture.get(change.slot)
        if (shown && shown.now.id === change.now.id) shown.now = change.now
        else this.furniture.set(change.slot, { slot: change.slot, now: change.now, icon: null, shelf: undefined })
        return true
      }
      case 'shelf': {
        const shown = this.furniture.get(change.furniture)
        if (!shown || change.shelf < 1 || change.shelf > shown.now.shelves.length) return false
        const { product, units, label } = change
        const shelves = shown.now.shelves.slice()
        shelves[change.shelf - 1] = label === undefined ? { product, units } : { product, units, label }
        shown.now = { ...shown.now, shelves }
        return true
      }
      case 'dock':
        this.dock = change.crates
        return true
      case 'cargo':
        this.cargo = change.crates
        return true
      case 'icon': {
        const shown = this.furniture.get(change.furniture)
        if (!shown) return false
        shown.icon = change.icon
        shown.shelf = change.icon ? change.shelf : undefined
        return true
      }
      case 'line': {
        const shown = this.furniture.get(change.checkout)
        if (!shown) return false
        shown.now = { ...shown.now, line: change.people }
        return true
      }
      case 'balance':
        this.balance = change.now
        return true
      case 'price':
        this.prices.set(change.product, change.price)
        return true
      case 'receipt':
        // si vede e basta: il saldo arriva con `balance`
        return this.furniture.has(change.checkout)
      case 'shop':
        this.state = change.state
        return true
      case 'name':
        this.name = change.name
        return true
      case 'colors':
        this.main = change.main
        this.second = change.second
        return true
      case 'structure':
        this.structure = change.structure
        return true
      case 'ground': case 'sign':
        return true                                              // non ancora
    }
  }

  /** Che cosa c'è su un ripiano, da 1. Come nei tratti, l'arredo `NONE` è lo scarico, e i ripiani sono i suoi posti. `null`: non c'è quel ripiano. */
  shelf(slot: Slot, shelf: number): { readonly product: CatalogId | null; readonly units: number } | null {
    if (slot !== NONE) return this.furniture.get(slot)?.now.shelves[shelf - 1] ?? null
    const crate = this.dock[shelf - 1]
    return crate === undefined ? null : crate ?? EMPTY
  }
  /** Le caselle dei posti dello scarico. Il settimo c'è solo finché lì aspetta l'ultimo collo di buste (ME-113). Finché sono le stesse, l'elenco è lo stesso. */
  get dockCells(): readonly Cell[] {
    const { structure: { dockCells }, dock } = this
    if (dock.length <= dockCells.length) return dockCells
    if (this.withExtra[0] !== dockCells[0]) this.withExtra = [...dockCells, EXTRA_CRATE]
    return this.withExtra
  }
  private withExtra: readonly Cell[] = []
  /** La stanza di una casella: 0 fuori. */
  roomAt(cell: Cell): number { return onGrid(cell) ? this.structure.rooms[cell.floor]?.[cellNumber({ ...cell, floor: 0 })] ?? 0 : 0 }
  /** L'arredo con questo id. Alla pagina si parla con gli id, mai con i posti dei messaggi, che si riusano. */
  furnitureById(id: number): ShownFurniture | null {
    for (const shown of this.furniture.values()) if (shown.now.id === id) return shown
    return null
  }
  personById(id: number): ShownPerson | null {
    for (const shown of this.people.values()) if (shown.person.id === id) return shown
    return null
  }
  owner(): ShownPerson | null {
    for (const shown of this.people.values()) if (shown.person.kind === 'owner') return shown
    return null
  }
}
