// Le due tabelle che lo shader legge (docs/tecnica/negozio-3d.md, 4.1): i colori, una riga per arredo e per prodotto, una colonna per
// zona; e gli arredi, una riga l'uno, con le ante e se si vedono. Dipingere o aprire un'anta vuol dire scrivere pochi numeri.
import { DataTexture, FloatType, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import type { TextureDataType } from 'three'
import type { Zone } from '../shared/models'
import type { Door } from './model'
import type { Standing } from './grid'

/** Le zone di un modello (modelli.md, M7) e le righe che WebGL 2 garantisce. */
export const ZONES = 16, ROWS = 2048
/** In un arredo la prima colonna dice se si vede e a che punto è il montaggio, le altre quattro sono le sue parti mobili (modelli.md, M11). */
const THING_COLUMNS = 5
const KINDS = { turn: 0, slide: 1, rise: 2 }

/** Oltre quanti pezzi cambiati conviene rimandare alla scheda la tabella intera. */
const PIECES = 256

/** Una tabella che lo shader legge punto per punto: `columns` punti per riga, quattro numeri per punto. */
class Table {
  readonly texture: DataTexture
  private readonly numbers: Uint8Array | Float32Array
  private whole = false
  constructor(private readonly columns: number, type: TextureDataType) {
    this.numbers = type === FloatType ? new Float32Array(columns * ROWS * 4) : new Uint8Array(columns * ROWS * 4)
    this.texture = new DataTexture(this.numbers, columns, ROWS, RGBAFormat, type)
    this.texture.onUpdate = () => { this.whole = false }
    this.texture.needsUpdate = true
  }
  /** Il numero `which` di un punto, da 0 a 3. */
  read(row: number, column: number, which: number): number { return this.numbers[(row * this.columns + column) * 4 + which] }
  write(row: number, column: number, a: number, b: number, c: number, d: number): void {
    const { numbers, texture } = this, at = (row * this.columns + column) * 4, w = numbers[at], x = numbers[at + 1], y = numbers[at + 2], z = numbers[at + 3]
    numbers[at] = a; numbers[at + 1] = b; numbers[at + 2] = c; numbers[at + 3] = d
    // si confronta ciò che sta nella tabella, che è meno preciso di ciò che le si dà: altrimenti un numero fermo sembrerebbe sempre nuovo
    if (numbers[at] === w && numbers[at + 1] === x && numbers[at + 2] === y && numbers[at + 3] === z) return
    texture.needsUpdate = true
    if (this.whole) return
    // alla scheda si rimanda solo ciò che è cambiato
    if (texture.updateRanges.length < PIECES) texture.addUpdateRange(at, 4)
    else { this.whole = true; texture.clearUpdateRanges() }
  }
}

/** Le righe libere di una tabella: chi se ne va lascia la sua al prossimo. */
class Rows {
  private readonly free: number[] = []
  private next = 0
  take(): number {
    const row = this.free.pop() ?? this.next++
    if (row >= ROWS) throw new RangeError(`tabella piena: ${ROWS} righe`)
    return row
  }
  give(row: number): void { this.free.push(row) }
}

/** Un colore scritto `#rrggbb`, in tre byte. */
export function bytesOf(color: string): [number, number, number] {
  const number = Number.parseInt(color.slice(1), 16)
  if (color.length !== 7 || color[0] !== '#' || Number.isNaN(number)) throw new Error(`«${color}» non è un colore`)
  return [number >> 16, (number >> 8) & 255, number & 255]
}

export class Palette {
  private readonly colorTable: Table
  private readonly finishTable: Table
  private readonly rows = new Rows()
  readonly colors: DataTexture
  /** Quanto ogni zona è opaca, metallica e luminosa; il quarto numero dice se lì va l'etichetta. */
  readonly finish: DataTexture

  /** `columns`: quanti colori ha una riga. A una persona ne servono più che a un modello. */
  constructor(columns = ZONES) {
    this.colorTable = new Table(columns, UnsignedByteType)
    this.finishTable = new Table(columns, UnsignedByteType)
    this.colors = this.colorTable.texture
    this.finish = this.finishTable.texture
    this.colors.colorSpace = SRGBColorSpace
  }

  /** Una riga nuova. `colorOf`: il colore vero di una zona, al posto di quello di partenza. */
  add(zones: readonly Zone[], colorOf: (zone: Zone) => string): number {
    const row = this.rows.take()
    this.addAt(row, zones, colorOf)
    return row
  }
  /** La stessa cosa in una riga scelta da chi chiama: le persone hanno una tavolozza loro, con la riga che hanno nel movimento. */
  addAt(row: number, zones: readonly Zone[], colorOf: (zone: Zone) => string): void {
    this.paint(row, zones, colorOf)
    zones.forEach(({ name, rough, metal, glow }, i) => this.finishTable.write(row, i, Math.round(rough * 255), Math.round(metal * 255), Math.round(glow * 255), name === LABEL ? 255 : 0))
  }
  paint(row: number, zones: readonly Zone[], colorOf: (zone: Zone) => string): void {
    zones.forEach((zone, i) => this.colorTable.write(row, i, ...bytesOf(colorOf(zone)), 255))
  }
  remove(row: number): void { this.rows.give(row) }
  dispose(): void { this.colors.dispose(); this.finish.dispose() }
}
/** La zona su cui il gioco disegna l'etichetta. */
export const LABEL = 'label'

export class ThingTable {
  private readonly table = new Table(THING_COLUMNS, FloatType)
  private readonly rows = new Rows()
  readonly texture = this.table.texture

  add(at: Standing, doors: readonly Door[]): number {
    const row = this.rows.take()
    for (let part = 1; part < THING_COLUMNS; part++) this.open(row, part, at, doors[part - 1], 0)
    this.table.write(row, 0, 1, 0, 0, 0)
    return row
  }
  show(row: number, visible: boolean): void { this.table.write(row, 0, visible ? 1 : 0, this.table.read(row, 0, 1), this.table.read(row, 0, 2), 0) }
  /** Di ciò che non è ancora pronto (negozio-3d.md, 6.4): fin dove è già montato, in metri, e quanto si vede la sagoma sopra, da 0 a 1. */
  grow(row: number, height: number, sketch: number): void { this.table.write(row, 0, this.table.read(row, 0, 0), height, sketch, 0) }
  /** Di quanto è aperta una parte mobile, da 0 a 1. */
  open(row: number, part: number, at: Standing, door: Door | undefined, much: number): void {
    if (!door) { this.table.write(row, part, 0, 0, 0, 0); return }
    const cos = Math.cos(at.turn), sin = Math.sin(at.turn), amount = door.amount * much
    if (door.kind === 'turn') this.table.write(row, part, at.x + door.x * cos + door.z * sin, at.z - door.x * sin + door.z * cos, (amount * Math.PI) / 180, KINDS.turn)
    // ciò che scorre va verso la destra di chi guarda il fronte
    else if (door.kind === 'slide') this.table.write(row, part, amount * cos, -amount * sin, 0, KINDS.slide)
    else this.table.write(row, part, 0, 0, amount, KINDS.rise)
  }
  remove(row: number): void { this.rows.give(row) }
  dispose(): void { this.texture.dispose() }
}
