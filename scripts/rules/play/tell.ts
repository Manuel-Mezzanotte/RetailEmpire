// La partita raccontata a parole: che cosa c'è, e che cosa cambia mentre il tempo passa.
import { DAY, getFurniture, nameOf } from '../../../src/catalog'
import type { CatalogId, Cell, Slot, Time } from '../../../src/shared/basics'
import { ACTION, readSegments, type Change, type DockCrate, type FurnitureLook, type Holding, type PersonLook } from '../../../src/shared/frame'
import type { Snapshot } from '../../../src/shared/snapshot'
import { format, furnitureName } from '../../../src/text'
import { FACING_NAMES } from './words'

export type Everything = Omit<Snapshot, 'step' | 'pace'>

const it = format.it
const SHOP = { open: 'aperto', closing: 'in chiusura', closed: 'chiuso' }
const FACES = { happy: 'contento', calm: 'tranquillo', upset: 'scontento' }
const TROUBLE = { unserved: 'non c’è nessuno a servire', empty: 'è vuoto', build: 'è da montare' }
/** Le caselle si leggono come nei capitoli, contate dall'angolo del lotto di partenza. */
const cellName = ({ col, row, floor }: Cell): string => `(${col - 48}, ${row - 66}${floor ? `, piano ${floor}` : ''})`
const goods = (product: CatalogId, units: number): string => `${units} × ${nameOf(product).it}`
const crates = (all: readonly (DockCrate | null)[]): string => all.flatMap((crate) => (crate ? [goods(crate.product, crate.units)] : [])).join(', ') || 'niente'
export const when = (now: Time): string => { const day = Math.floor(now / DAY) + 1; return `giorno ${day}, ${it.weekday(day)}, ${it.hour(now)}` }

function pieceState({ state, arrives, built, line }: FurnitureLook): string {
  if (state === 'ghost') return arrives === undefined ? 'in viaggio' : `in viaggio, arriva: ${when(arrives)}`
  if (state === 'parcel') return built === undefined ? 'è un pacco da montare' : `è un pacco, montato al ${it.percent(built)}`
  return line ? `pronto, ${line} in fila` : 'pronto'
}
function handsOf({ what, products = [], paid }: Holding): string {
  if (what === 'crate') return `un collo di ${products[0] ? nameOf(products[0]).it : 'chi sa che cosa'}`
  const each = [...Map.groupBy(products, (product) => product)].map(([product, some]) => goods(product, some.length))
  if (what !== 'basket' && what !== 'cart') return each.join(', ')
  return `un ${what === 'basket' ? 'cestino' : 'carrello'} ${each.length > 0 ? `con ${each.join(', ')}` : 'vuoto'}${paid ? ', già pagati' : ''}`
}

/** Chi racconta ciò che cambia: si ricorda i nomi, perché i messaggi alla vista dicono solo i posti. */
export class Teller {
  private readonly pieces = new Map<Slot, FurnitureLook>()
  private readonly people = new Map<Slot, PersonLook>()

  constructor({ furniture, people }: Everything) {
    for (const { slot, now } of furniture) this.pieces.set(slot, now)
    for (const { who, person } of people) this.people.set(who, person)
  }

  private piece(slot: Slot): string { const look = this.pieces.get(slot); return look ? `${furnitureName(look, 'it')} (#${look.id})` : `l’arredo al posto ${slot}` }
  private person(who: Slot): string {
    const look = this.people.get(who)
    return look?.kind === 'owner' ? 'il proprietario' : look ? `il ${look.kind === 'customer' ? 'cliente' : 'dipendente'} ${look.id}` : `chi sta al posto ${who}`
  }

  /** Un cambiamento in una riga; `null` se serve solo a disegnare. */
  say(change: Change): string | null {
    switch (change.is) {
      case 'enter': if ('vehicle' in change) return null; this.people.set(change.who, change.person); return `entra ${this.person(change.who)}`
      case 'leave': { const name = this.person(change.who); this.people.delete(change.who); return `esce ${name}` }
      case 'hands': return `${this.person(change.who)} ${change.holds ? `ha in mano ${handsOf(change.holds)}` : 'non ha più niente in mano'}`
      case 'mood': return `${this.person(change.who)} è ${FACES[change.face]}${change.hurry ? ' e ha fretta' : ''}`
      case 'furniture': {
        if (change.now) this.pieces.set(change.slot, change.now)
        const name = this.piece(change.slot)
        if (!change.now) this.pieces.delete(change.slot)
        return change.now ? `${name} in ${cellName(change.now.place)}: ${pieceState(change.now)}` : `${name} non c’è più`
      }
      case 'shelf': return `${this.piece(change.furniture)}, ripiano ${change.shelf}: ${change.product ? goods(change.product, change.units) : 'libero'}`
      case 'dock': return `allo scarico: ${crates(change.crates)}`
      case 'cargo': return `sul camion: ${crates(change.crates)}`
      case 'icon': return change.icon && `${this.piece(change.furniture)}${change.shelf ? `, ripiano ${change.shelf},` : ''} ${TROUBLE[change.icon]}`
      case 'line': return `${this.piece(change.checkout)}: ${change.people} in fila`
      case 'balance': return `il saldo è ${it.money(change.now)}`
      case 'price': return `${nameOf(change.product).it}: ${it.money(change.price)}`
      case 'receipt': return `${this.piece(change.checkout)}: ${it.income(change.total)}`
      case 'shop': return `il negozio è ${SHOP[change.state]}`
      case 'name': return `il negozio si chiama ${change.name}`
      case 'colors': return `i colori del negozio sono ${change.main} e ${change.second}`
      case 'structure': return 'la pianta è cambiata'
      case 'path': return null
      case 'ground': case 'sign': return null                   // non ancora
    }
  }
}

/** Com'è il negozio adesso, una riga per cosa. */
export function describe(all: Everything): string[] {
  const { shop, now, balance, furniture, people, dock, cargo } = all, yard = new Map<string, number>(), owner = people.find(({ person }) => person.kind === 'owner')
  const going = owner && readSegments(all).find(({ who }) => who === owner.who)
  const pieces = furniture.flatMap(({ now: look, icon }) => {
    const { name, stands } = getFurniture(look.model)
    if (stands === 'yard') { yard.set(name.it, (yard.get(name.it) ?? 0) + 1); return [] }
    const shelves = look.shelves.map(({ product, units }, i) => `${i + 1}: ${product ? goods(product, units) : 'libero'}`)
    const where = `${cellName(look.place)} verso ${FACING_NAMES[look.place.facing]}`
    return [`  #${look.id} ${furnitureName(look, 'it')} · ${where} · ${icon ? TROUBLE[icon] : pieceState(look)}${shelves.length ? ` · ${shelves.join(' · ')}` : ''}`]
  })
  return [
    `${shop.name} · ${SHOP[shop.state]} · ${when(now)} · ${it.money(balance)}`,
    `Clienti: ${people.filter(({ person }) => person.kind === 'customer').length}`,
    ...(going ? [`Proprietario: ${cellName({ col: Math.floor(going.fromX) + 1, row: Math.floor(going.fromZ) + 1, floor: going.floor })}, ${going.action === ACTION.walk ? 'cammina' : 'fermo'}`] : []),
    `Arredi: ${pieces.length || 'nessuno'}`, ...pieces,
    ...(yard.size ? [`Sul piazzale: ${[...yard].map(([name, count]) => `${count} × ${name}`).join(', ')}`] : []),
    `Allo scarico: ${crates(dock)}`,
    ...(cargo.length ? [`Sul camion: ${crates(cargo)}`] : []),
  ]
}
