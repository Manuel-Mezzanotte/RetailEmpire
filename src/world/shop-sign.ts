// L'insegna del negozio (docs/progetto/9-aspetto.md, AS-43 e AS-45; docs/tecnica/negozio-3d.md, 4.3): un pannello bianco con il simbolo
// nel suo tondo e il nome in rilievo, e sotto una striscia. Le lettere solide arrivano con `sign.glb`; intanto simbolo e nome sono la
// stessa figura ripetuta in strati, uno davanti all'altro.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, FrontSide, Group, Mesh, MeshStandardMaterial } from 'three'
import symbols from '../shared/symbols/shop.json'
import { DARK_INK, TINTS } from '../shared/tints'
import type { Company } from './furniture'
import { CAPITALS, SYMBOL, fontOf } from './labels'

/** Una scritta con le maiuscole alte 1: quanto è larga, quanto esce sopra le maiuscole e quanto sotto la riga. */
export interface Ink { readonly wide: number; readonly above: number; readonly below: number }

/** Il pannello dell'insegna di partenza, in metri: la larghezza segue il nome (AS-45). */
export const PANEL = { widest: 6, narrowest: 2, high: 0.8, thick: 0.1 }
/** Le maiuscole sono alte così, e mai meno di così. */
const TALL = 0.42, LEAST = 0.3
/** La striscia in basso, e quanto è più corta del pannello. */
const STRIP = { up: 0.05, high: 0.06, shorter: 0.12, out: 0.02 }
const RADIUS = 0.25, MARGIN = 0.15, GAP = 0.16, AIR = 0.012
/** In mezzo allo spazio sopra la striscia stanno in fila il tondo e il nome. */
const MIDDLE = (STRIP.up + STRIP.high + PANEL.high) / 2

/** Dove va ogni cosa: x dal mezzo del pannello, y dal suo bordo in basso. */
export interface SignPlan {
  readonly wide: number
  readonly disc: { readonly x: number; readonly y: number }
  /** Da dove comincia il nome, la sua riga, quanto sono alte le maiuscole, e quanto si stringono le lettere: 1, niente. */
  readonly name: { readonly x: number; readonly y: number; readonly tall: number; readonly narrow: number } | null
}

export function planSign(ink: Ink): SignPlan {
  const room = PANEL.widest - MARGIN * 2 - RADIUS * 2 - GAP
  // l'anello di una «Å» resta nel pannello; gli altri accenti, e le code, ci stanno già
  const most = Math.min(TALL, (PANEL.high - AIR - MIDDLE) / (ink.above - 0.5))
  // un nome che non ci sta si rimpicciolisce metà in altezza e metà stringendosi; arrivato a 30 cm si stringe e basta
  const fits = Math.min(1, room / (ink.wide * most)), tall = Math.max(LEAST, most * Math.sqrt(fits)), narrow = Math.min(1, room / (ink.wide * tall))
  const long = ink.wide * tall * narrow, all = RADIUS * 2 + (long ? GAP + long : 0)
  return {
    wide: Math.max(PANEL.narrowest, all + MARGIN * 2),
    disc: { x: RADIUS - all / 2, y: MIDDLE },
    name: long ? { x: RADIUS * 2 + GAP - all / 2, y: MIDDLE - tall / 2, tall, narrow } : null,
  }
}

const PATHS = Object.values(symbols)
/** Quanti punti dell'immagine per ogni metro di insegna, e quanti per il simbolo. */
const SHARP = 340, SIDE = 256
/** Quanto escono dal pannello le lettere e il tondo; quanto il simbolo esce dal tondo; quanto è grande rispetto al raggio. */
const LETTERS_OUT = 0.05, DISC_OUT = 0.03, SYMBOL_OUT = 0.03, SYMBOL_WIDE = 1.5

export class ShopSign {
  readonly group = new Group()
  private readonly made: { dispose(): void }[] = []
  private readonly panel = this.solid(new BoxGeometry(1, PANEL.high, PANEL.thick).translate(0, PANEL.high / 2, 0), TINTS[0].color)
  private readonly strip = this.solid(new BoxGeometry(1, STRIP.high, STRIP.out).translate(0, STRIP.up + STRIP.high / 2, (PANEL.thick + STRIP.out) / 2), TINTS[0].color)
  private readonly disc = this.solid(new CylinderGeometry(RADIUS, RADIUS, DISC_OUT, 64).rotateX(Math.PI / 2).translate(0, 0, (PANEL.thick + DISC_OUT) / 2), TINTS[0].color)
  private readonly symbol = new Relief(SIDE, SIDE, SYMBOL_OUT, '#ffffff')
  private readonly name = new Relief(Math.round(PANEL.widest * SHARP), Math.round(PANEL.high * SHARP), LETTERS_OUT, DARK_INK)

  constructor() {
    this.group.add(this.panel, this.strip, this.disc, this.symbol.mesh, this.name.mesh)
    this.symbol.mesh.scale.set(RADIUS * SYMBOL_WIDE, RADIUS * SYMBOL_WIDE, 1)
  }
  private solid(geometry: BufferGeometry, color: string): Mesh<BufferGeometry, MeshStandardMaterial> {
    const material = new MeshStandardMaterial({ color, roughness: 0.5 }), mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    this.made.push(geometry, material)
    return mesh
  }

  /** Il nome può mancare: allora c'è solo il simbolo. Prima serve il carattere del gioco (`loadFonts`). */
  show(text: string, symbol: number, { main, second }: Company): void {
    const { name, disc, wide } = planSign(this.name.measure(text)), front = PANEL.thick / 2
    this.panel.scale.x = wide
    this.strip.scale.x = wide - STRIP.shorter
    this.strip.material.color.set(second)
    this.disc.material.color.set(main)
    this.disc.position.set(disc.x, disc.y, 0)
    this.symbol.mesh.position.set(disc.x, disc.y - (RADIUS * SYMBOL_WIDE) / 2, front + DISC_OUT)
    this.symbol.draw((pen) => {
      const scale = (SIDE / SYMBOL) * 0.96
      pen.translate((SIDE - SYMBOL * scale) / 2, (SIDE - SYMBOL * scale) / 2)
      pen.scale(scale, scale)
      pen.fill(new Path2D(PATHS[symbol]))
    })
    this.name.mesh.visible = !!name
    if (!name) return
    this.name.mesh.scale.set(PANEL.widest, PANEL.high, 1)
    this.name.mesh.position.set(0, 0, front)
    this.name.draw((pen, width, height) => {
      pen.translate(width / 2 + name.x * SHARP, height - name.y * SHARP)
      pen.scale((name.tall * SHARP) / (CAPITALS * BIG) * name.narrow, (name.tall * SHARP) / (CAPITALS * BIG))
      pen.font = fontOf(BIG)
      pen.fillText(text, pen.measureText(text).actualBoundingBoxLeft, 0)
    })
  }

  dispose(): void { for (const thing of [...this.made, this.symbol, this.name]) thing.dispose() }
}
/** La misura con cui si scrive, prima di rimpicciolire: grande, così il browser non arrotonda la larghezza delle lettere. */
const BIG = 200

const LAYERS = 14
/** Quanto sono più scuri i fianchi della faccia davanti. */
const FLANK = 0.62
/** Dove si vede meno di così non c'è niente, nemmeno l'ombra. */
const NOTHING = 0.05

/** Una figura piatta di un colore solo, con uno spessore. Il suo mezzo in basso è l'origine; larghezza e altezza le dà `mesh.scale`. */
class Relief {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>
  private readonly pen: CanvasRenderingContext2D
  private readonly picture: CanvasTexture

  constructor(private readonly width: number, private readonly height: number, deep: number, color: string) {
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')
    if (!pen) throw new Error('il browser non dà una tela per scrivere')
    canvas.width = width
    canvas.height = height
    this.pen = pen
    this.picture = new CanvasTexture(canvas)
    this.picture.anisotropy = 8
    // gli strati si stendono dal più lontano al più vicino, sfumati uno sull'altro: così i bordi sono lisci
    const how = { roughness: 0.5, vertexColors: true, alphaMap: this.picture, alphaTest: NOTHING, transparent: true, depthWrite: false, shadowSide: FrontSide }
    this.mesh = new Mesh(layered(deep), new MeshStandardMaterial({ color: new Color(color), ...how }))
    this.mesh.castShadow = true
  }
  /** Quanto è grande una scritta con le maiuscole alte 1. */
  measure(text: string): Ink {
    this.pen.font = fontOf(BIG)
    const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = this.pen.measureText(text), capital = CAPITALS * BIG
    return { wide: text ? (left + right) / capital : 0, above: Math.max(1, above / capital), below: Math.max(0, below / capital) }
  }
  /** Ridisegna la figura: bianco dove c'è, nero dove non c'è. */
  draw(by: (pen: CanvasRenderingContext2D, width: number, height: number) => void): void {
    const { pen, width, height } = this
    pen.reset()
    pen.fillRect(0, 0, width, height)
    pen.fillStyle = '#ffffff'
    by(pen, width, height)
    this.picture.needsUpdate = true
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.picture.dispose() }
}

/** Tanti rettangoli uguali, larghi e alti 1, dal più lontano al più vicino. */
function layered(deep: number): BufferGeometry {
  const at: number[] = [], normals: number[] = [], uvs: number[] = [], shades: number[] = [], index: number[] = []
  for (let layer = 0; layer < LAYERS; layer++) {
    const first = layer * 4, z = (deep * (layer + 1)) / LAYERS, shade = layer < LAYERS - 1 ? FLANK : 1
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      at.push(u - 0.5, v, z); normals.push(0, 0, 1); uvs.push(u, v); shades.push(shade, shade, shade)
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const geometry = new BufferGeometry()
  for (const [name, numbers, size] of [['position', at, 3], ['normal', normals, 3], ['uv', uvs, 2], ['color', shades, 3]] as const) geometry.setAttribute(name, new BufferAttribute(Float32Array.from(numbers), size))
  geometry.setIndex(index)
  return geometry
}
