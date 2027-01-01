// Che cosa c'è scritto sugli arredi (docs/tecnica/negozio-3d.md, 4.3): il cartellino di ogni ripiano (AS-37) e il numero sul cartello di
// una cassa (CO-123). Dove si scrive lo dice il modello, con i suoi punti e i suoi riquadri; il colore di un numero è quello che si legge
// meglio su ciò che c'è sotto (AS-21).
import type { WebGLRenderer } from 'three'
import { getFurniture } from '../catalog'
import type { CatalogId, Slot } from '../shared/basics'
import { DARK_INK } from '../shared/tints'
import type { Language } from '../text'
import { format } from '../text'
import type { Writing } from './digits'
import { Digits } from './digits'
import type { Company, Furniture, StandingFurniture } from './furniture'
import { colorOf } from './furniture'
import { toGround } from './grid'
import { inkOn } from './labels'
import type { Wardrobe } from './materials'
import type { Model, Panel } from './model'
import type { Prints, TagLook } from './prints'
import type { ShopCopy } from './shop-copy'
import type { Stock } from './stock'

/** Il numero di un arredo, su ogni riquadro in cui il modello lo vuole. */
export function numbersOn({ look, at, model }: StandingFurniture, company: Company): Writing[] {
  return model.panels.filter(({ show }) => show === 'number').map((panel) => {
    const { x, z } = toGround(at, panel.x, panel.z), { y, width, height, turn } = panel
    return { x, y, z, width, height, turn: at.turn + turn, text: String(look.number), ink: inkOn(colorOf(model.zones[zoneBehind(model, panel)], company, look)) }
  })
}

/** Quanto può stare lontano un riquadro dalla faccia che ha dietro, in metri: poco più dei 5 millimetri di `modelli.md`, 3.2. */
const BEHIND = 0.006
/** La zona di colore della faccia che un riquadro ha dietro: quella del vertice più vicino, fra quelli che stanno lì e guardano dalla stessa parte. */
function zoneBehind({ near: { opaque } }: Model, { x, y, z, turn }: Panel): number {
  const outX = Math.sin(turn), outZ = Math.cos(turn)
  let zone = 0, closest = Infinity
  if (opaque) for (let i = 0; i < opaque.at.length / 3; i++) {
    const dx = x - opaque.at[i * 3], dy = y - opaque.at[i * 3 + 1], dz = z - opaque.at[i * 3 + 2], gap = dx * outX + dz * outZ, away = Math.hypot(dx, dy, dz)
    if (gap < 0 || gap > BEHIND || away >= closest || opaque.normals[i * 4] * outX + opaque.normals[i * 4 + 2] * outZ < 120) continue
    closest = away
    zone = opaque.data[i * 4]
  }
  return zone
}

/**
 * Un cartellino, in metri: le sue misure, e quanto è alta l'etichetta di un modulo del magazzino. Poi quanto spunta sopra il piano della merce,
 * quanto sta staccato dal bordo e da ciò che ha sotto e, in radianti, di quanto guarda in su, se niente lo costringe a sdraiarsi.
 */
const TAG = { width: 0.17, height: 0.075, label: 0.09, over: 0.01, off: 0.005, lean: 0.35 }

type Price = Model['prices'][number]
/** Il ripiano più basso di un frigo ha davanti la soglia, più alta del bordo di sotto di un cartellino: si cerca una volta sola per punto. */
const leans = new WeakMap<Price, number>()
/** Di quanto guarda in su il cartellino alto `height` che ha qui, a quota `top`, il suo bordo di sopra: quanto basta perché non entri in ciò che ha sotto. */
function leanOf({ near: { opaque } }: Model, price: Price, top: number, height: number): number {
  const known = leans.get(price)
  if (known !== undefined) return known
  let under = -Infinity
  // dove può arrivare: anche con il pittogramma accanto, e anche sdraiato
  const out = price.back ? -1 : 1, spots = [-1.5, -1, -0.5, 0, 0.5, 1].flatMap((across) => [0, 0.25, 0.5, 0.75, 1].map((ahead) => [price.x + out * across * (TAG.width / 2), price.z + out * (TAG.off + ahead * height)] as const))
  if (opaque) for (let i = 0; i < opaque.index.length; i += 3) {
    const [a, b, c] = [opaque.index[i], opaque.index[i + 1], opaque.index[i + 2]], { at } = opaque
    const bx = at[b * 3] - at[a * 3], bz = at[b * 3 + 2] - at[a * 3 + 2], cx = at[c * 3] - at[a * 3], cz = at[c * 3 + 2] - at[a * 3 + 2], area = bx * cz - cx * bz
    if (Math.abs(area) < 1e-9) continue
    for (const [x, z] of spots) {
      const dx = x - at[a * 3], dz = z - at[a * 3 + 2], u = (dx * cz - cx * dz) / area, v = (bx * dz - dx * bz) / area
      if (u < 0 || v < 0 || u + v > 1) continue
      const y = at[a * 3 + 1] + u * (at[b * 3 + 1] - at[a * 3 + 1]) + v * (at[c * 3 + 1] - at[a * 3 + 1])
      if (y < top) under = Math.max(under, y)
    }
  }
  const lean = Math.max(TAG.lean, Math.acos(Math.min(1, Math.max(0, (top - under - TAG.off) / height))))
  leans.set(price, lean)
  return lean
}

/** Che cosa dice il cartellino di un ripiano. */
export interface Said {
  /** Di quale prodotto è: `null`, il ripiano non ne ha. */
  readonly product: CatalogId | null
  /** Sul ripiano adesso non si vede niente. */
  readonly empty: boolean
  /** Il prezzo, già scritto; vuoto dove non si vende. */
  readonly price: string
}
/** Che cosa dicono i cartellini di un negozio, nella lingua di chi gioca. */
export function sayings({ furniture, prices }: Pick<ShopCopy, 'furniture' | 'prices'>, stock: Pick<Stock, 'now'>, language: () => Language): (slot: Slot, shelf: number) => Said {
  return (slot, shelf) => {
    const now = furniture.get(slot)?.now, look = now?.shelves[shelf - 1]
    if (!now || !look) return { product: null, empty: true, price: '' }
    // può essere già di un altro prodotto (ME-50), oppure tolto (ME-49), mentre i pezzi di prima sono ancora lì
    const product = look.label === undefined ? look.product : look.label
    // in magazzino non si vende: lì un prezzo non c'è
    const cents = product && getFurniture(now.model).category !== 'stockroom' ? prices.get(product) : undefined
    return { product, empty: !stock.now(slot, shelf)?.units, price: cents === undefined ? '' : format[language()].fullMoney(cents) }
  }
}

/** Il cartellino di ogni ripiano di un arredo (AS-37). Se il ripiano è vuoto ha accanto il pittogramma. Dove non si vende c'è l'etichetta del collo, in piccolo. */
export function tagsOn({ at, model }: Pick<StandingFurniture, 'at' | 'model'>, said: (shelf: number) => Said, look: (product: CatalogId) => TagLook): Writing[] {
  return model.prices.flatMap((point) => {
    const { shelf, x, y, z, back } = point, { product, empty, price } = said(shelf), { over, off } = TAG
    if (!product) return []
    const { line, aspect, whole, symbol } = look(product), out = back ? -1 : 1, height = price ? TAG.height : TAG.label
    const cut = !price ? { ...whole, width: height * aspect } : empty ? { ...symbol, width: height } : undefined
    // la telecamera guarda sempre dall'alto: anche se spunta un po' sopra il suo piano, il cartellino non copre la merce che ci sta
    const top = over + Math.min(...model.boards.filter((one) => one.shelf === shelf && one.y > y).map((one) => one.y), y + height), lean = leanOf(model, point, top, height)
    // il pittogramma si aggiunge a sinistra di chi legge, e il prezzo resta dov'era
    const aside = price && cut ? cut.width / 2 : 0, spot = toGround(at, x - out * aside, z + out * (off + (height / 2) * Math.sin(lean)))
    return [{
      ...spot, y: top - (height / 2) * Math.cos(lean), turn: at.turn + (back ? Math.PI : 0), lean, width: (price ? TAG.width : 0) + (cut?.width ?? 0), height,
      text: price, ink: DARK_INK, card: cut ? { line, cut } : { line },
    }]
  })
}

export class Tags {
  private readonly digits: Digits
  private stale = true
  /** Che cosa dice adesso ogni cartellino, in una riga. */
  private readonly told = new Map<string, string>()

  constructor(gl: WebGLRenderer, wardrobe: Wardrobe, private readonly prints: Pick<Prints, 'crates' | 'tag'>, private readonly furniture: Furniture, private readonly company: () => Company, private readonly said: ReturnType<typeof sayings>) {
    this.digits = new Digits(gl, wardrobe, prints.crates.texture)
  }
  get mesh(): Digits['mesh'] { return this.digits.mesh }

  /** È cambiato un arredo, un colore, un prezzo, la lingua o il piano: si riscrive tutto, una volta sola prima del prossimo fotogramma. */
  again(): void { this.stale = true }
  /** È cambiato un ripiano. Quasi sempre è un pezzo in più o in meno, e il cartellino dice ancora la stessa cosa. */
  shelf(slot: Slot, shelf: number): void { if (JSON.stringify(this.said(slot, shelf)) !== this.told.get(`${slot}:${shelf}`)) this.stale = true }

  update(floor: number): void {
    if (!this.stale) return
    this.stale = false
    this.told.clear()
    const company = this.company(), said = (slot: Slot, shelf: number): Said => { const now = this.said(slot, shelf); this.told.set(`${slot}:${shelf}`, JSON.stringify(now)); return now }
    this.digits.show([...this.furniture.all].filter(([, { look: { state, place } }]) => state === 'ready' && place.floor === floor)
      .flatMap(([slot, one]) => [...numbersOn(one, company), ...tagsOn(one, (shelf) => said(slot, shelf), this.prints.tag)]))
  }
  dispose(): void { this.digits.dispose() }
}
