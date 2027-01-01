// Le scritte sopra gli arredi (docs/tecnica/negozio-3d.md, 4.5; AS-101): quanto manca a ciò che è in viaggio (CO-57), o che qualcuno sta
// montando. Cartoncini girati verso chi guarda, davanti a tutto e sempre grandi uguali. Il fondo lo fa lo shader; la scritta è uno strato di
// una texture, rifatto quando cambia.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'
import type { WebGLRenderer } from 'three'
import { getFurniture } from '../catalog'
import type { Time } from '../shared/basics'
import type { Language } from '../text'
import { format, sayCard } from '../text'
import type { StandingFurniture } from './furniture'
import { FONT } from './labels'
import { Layers } from './layers'
import type { UnderWay } from './parcels'

/** Una scritta, e il punto della tela che ha sotto, in punti della pagina. `alpha`: quanto si vede, se sta comparendo o svanendo. */
export interface Sign { readonly text: string; readonly x: number; readonly y: number; readonly alpha?: number }
/** Un cartoncino che si vede: l'angolo in alto a sinistra e quanto è largo. */
export interface Card { readonly text: string; readonly left: number; readonly top: number; readonly width: number; readonly alpha: number }

/** Il vetro scuro dell'interfaccia: lo stesso delle barre. */
const BACK = '#0a3434', BACK_ALPHA = 0.87
/** Misure in punti della pagina: il cartoncino, il carattere, quanto sta sopra il suo punto e quanto devono stare lontani due cartoncini. */
const HIGH = 24, WIDEST = 300, SIDE = 9, LETTERS = 13, ROUND = 8, AWAY = 4, GAP = 3
const LETTERING = `600 ${LETTERS}px "${FONT}"`
/** Fin dove arriva una scritta sopra il suo punto. */
export const HIGHEST = AWAY + HIGH
/** Quante scritte diverse in tutto. */
const COUNT = 40

/** Dove cade sullo schermo un punto del negozio. */
export type ToScreen = (x: number, y: number, z: number) => { x: number; y: number }
/** Il punto più alto di un arredo, in mezzo: la scritta sta lì sopra, anche se di lui c'è solo la scatola o la parte di sotto. */
const over = ({ at, look: { model } }: Pick<StandingFurniture, 'at' | 'look'>, toScreen: ToScreen): { x: number; y: number } => toScreen(at.x, getFurniture(model).height / 1000, at.z)
/** L'ora arriva a scatti, l'arredo un attimo dopo: che mancano 0 minuti non si legge mai. */
const least = (left: Time): Time => Math.max(1, left)

/** Quanto manca a ciò che è in viaggio (CO-57), a partire da chi arriva prima. `now`: l'ora che si vede. */
export function countdowns(waiting: Iterable<StandingFurniture>, floor: number, now: Time, language: Language, toScreen: ToScreen): Sign[] {
  const coming = [...waiting].flatMap((one) => (one.look.arrives === undefined || one.look.place.floor !== floor ? [] : [{ ...one, arrives: one.look.arrives }]))
  return coming.sort((a, b) => a.arrives - b.arrives || a.look.id - b.look.id).map((one) => ({ ...over(one, toScreen), text: sayCard({ code: 'parcel.onTheWay', left: least(one.arrives - now) }, language) }))
}
/** Quanto manca a ciò che qualcuno sta montando (AS-101): solo il tempo, che cosa sia si vede. */
export function minutesLeft(underWay: readonly UnderWay[], language: Language, toScreen: ToScreen): Sign[] {
  return underWay.map((one) => ({ ...over(one, toScreen), text: format[language].duration(least(one.left)) }))
}

/** Un posto già preso sullo schermo, da un'icona. */
export interface Taken { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }
/**
 * Quali si vedono: `signs` comincia da quelle che contano di più, e chi ne coprirebbe una già messa non si vede. Chi coprirebbe un'icona le sta
 * sopra: si leggono tutte e due.
 */
export function layOut(signs: readonly Sign[], widthOf: (text: string) => number, icons: readonly Taken[] = []): Card[] {
  const cards: Card[] = []
  for (const { text, x, y, alpha = 1 } of signs) {
    const width = widthOf(text), left = x - width / 2, usual = y - HIGHEST
    const top = Math.min(usual, ...icons.filter((icon) => left < icon.right + GAP && icon.left < left + width + GAP && usual < icon.bottom + GAP && icon.top < usual + HIGH + GAP).map((icon) => icon.top - GAP - HIGH))
    if (!cards.some((other) => left < other.left + other.width + GAP && other.left < left + width + GAP && Math.abs(top - other.top) < HIGH + GAP)) cards.push({ text, left, top, width, alpha })
  }
  return cards
}

const VERTEX = /* glsl */ `
attribute vec4 aCard; attribute float aFade; uniform vec2 uView; uniform float uDensity;
varying vec2 vAt; flat varying vec2 vSize; flat varying float vLayer; flat varying float vFade;
void main() {
  vFade = aFade; vSize = vec2(aCard.z, ${HIGH}.0) * uDensity; vAt = vec2(position.x, 1.0 - position.y) * vSize; vLayer = aCard.w;
  /* su un punto intero dello schermo, altrimenti le lettere vengono sfocate */
  vec2 at = floor(aCard.xy * uDensity + 0.5) + vAt;
  gl_Position = vec4(at.x / uView.x * 2.0 - 1.0, 1.0 - at.y / uView.y * 2.0, 0.0, 1.0);
}`
const FRAGMENT = /* glsl */ `
uniform mediump sampler2DArray uWords; uniform vec3 uBack; uniform vec2 uLayer; uniform float uDensity;
varying vec2 vAt; flat varying vec2 vSize; flat varying float vLayer; flat varying float vFade;
void main() {
  float words = texture(uWords, vec3(vAt / uLayer, vLayer)).a;
  vec2 corner = abs(vAt - vSize * 0.5) - vSize * 0.5 + ${ROUND}.0 * uDensity;
  float inside = clamp(${ROUND}.0 * uDensity - length(max(corner, 0.0)) + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(mix(uBack, vec3(1.0), words), mix(${BACK_ALPHA}, 1.0, words) * inside * vFade);
  #include <colorspace_fragment>
}`

export class Signs {
  readonly mesh: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  private readonly material: ShaderMaterial
  private readonly cards = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4)
  private readonly fades = new InstancedBufferAttribute(new Float32Array(COUNT), 1)
  private layers: Layers | null = null
  /** Punti veri per ogni punto della pagina: se cambia, le scritte si rifanno. */
  private density = 0
  /** Che cosa c'è scritto in ogni strato. */
  private readonly written: (string | null)[] = Array<null>(COUNT).fill(null)
  private readonly widths = new Map<string, number>()
  /** Serve solo a misurare le parole. */
  private readonly pen: CanvasRenderingContext2D

  constructor(private readonly gl: WebGLRenderer) {
    const pen = document.createElement('canvas').getContext('2d')
    if (!pen) throw new Error('questo browser non dà un canvas')
    this.pen = pen
    const plane = new PlaneGeometry(1, 1).translate(0.5, 0.5, 0)
    this.geometry.setAttribute('position', plane.getAttribute('position'))
    this.geometry.setIndex(plane.getIndex())
    this.cards.setUsage(DynamicDrawUsage)
    this.fades.setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('aCard', this.cards)
    this.geometry.setAttribute('aFade', this.fades)
    this.geometry.instanceCount = 0
    this.material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uView: { value: new Vector2() }, uDensity: { value: 1 }, uWords: { value: null }, uBack: { value: new Color(BACK) }, uLayer: { value: new Vector2() } },
    })
    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.matrixAutoUpdate = this.mesh.visible = this.mesh.frustumCulled = false
    this.mesh.renderOrder = 40
  }

  /** Le scritte di questo fotogramma, da quella che conta di più. */
  show(signs: readonly Sign[], icons: readonly Taken[]): void {
    this.mesh.visible = signs.length > 0
    if (!signs.length) return
    const { uniforms } = this.material, density = this.gl.getPixelRatio()
    if (density !== this.density) this.resize(density)
    this.gl.getDrawingBufferSize(uniforms.uView.value as Vector2)
    const cards = layOut(signs, (text) => this.widthOf(text), icons).slice(0, COUNT), wanted = new Set(cards.map(({ text }) => text))
    cards.forEach(({ text, left, top, width, alpha }, i) => { this.cards.setXYZW(i, left, top, width, this.layerOf(text, wanted)); this.fades.setX(i, alpha) })
    this.geometry.instanceCount = cards.length
    this.cards.needsUpdate = this.fades.needsUpdate = true
  }
  private resize(density: number): void {
    const { uniforms } = this.material, size = new Vector2(Math.ceil(WIDEST * density), Math.ceil(HIGH * density))
    this.layers?.dispose()
    this.layers = new Layers(this.gl, size.x, COUNT, size.y)
    this.density = density
    this.written.fill(null)
    uniforms.uLayer.value = size
    uniforms.uDensity.value = density
    uniforms.uWords.value = this.layers.texture
  }
  /** Lo strato con questa scritta: se non c'è, si scrive in uno libero o al posto di una che adesso non serve. */
  private layerOf(text: string, wanted: ReadonlySet<string>): number {
    const { written } = this, here = written.indexOf(text)
    if (here >= 0) return here
    const layer = written.findIndex((old) => old === null || !wanted.has(old))
    written[layer] = text
    this.layers?.one(layer, (pen) => {
      pen.scale(this.density, this.density)
      pen.font = LETTERING
      pen.fillStyle = '#fff'
      pen.textBaseline = 'middle'
      pen.fillText(text, SIDE, HIGH / 2 + 0.5)
    })
    return layer
  }
  private widthOf(text: string): number {
    let width = this.widths.get(text)
    if (width === undefined) {
      this.pen.font = LETTERING
      width = Math.min(WIDEST, Math.ceil(this.pen.measureText(text).width) + SIDE * 2)
      this.widths.set(text, width)
    }
    return width
  }
  dispose(): void { this.layers?.dispose(); this.geometry.dispose(); this.material.dispose() }
}
