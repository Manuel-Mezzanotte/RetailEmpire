// Le cifre che il gioco scrive sugli arredi (docs/tecnica/negozio-3d.md, 4.3): tanti riquadri in una chiamata sola, ognuno con il suo testo.
// Quale segno c'è in un punto lo trova lo shader, e lo prende da una texture con uno strato per segno: così due segni vicini non si mescolano.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry } from 'three'
import type { WebGLRenderer } from 'three'
import { CAPITALS, fontOf } from './labels'
import { Layers } from './layers'
import type { Recipe, Wardrobe } from './materials'

/** Tutto ciò che si può scrivere: basta per i numeri e per gli importi, nelle due lingue. */
const SIGNS = [...'0123456789,.€+−\u00a0']
/** Quanti segni ha un testo al massimo: cinque bit l'uno, sei in ognuno dei suoi due numeri. Zero: il testo è finito. */
const MOST = 12, BITS = 5, EACH = 6
/** Uno strato: quanti punti ha di lato, quanto è grande il carattere, da dove comincia il segno e dove sta la riga, contando dall'alto. */
const SIDE = 128, FONT = 0.8, FROM = 0.12, LINE = 0.76
/** Quanto del riquadro occupano le cifre, in altezza e in larghezza. */
const HIGH = 0.84, WIDE = 0.9

/** Un testo in mezzo al suo riquadro: il centro, verso dove guarda, le misure in metri, il colore. */
export interface Writing {
  readonly x: number; readonly y: number; readonly z: number; readonly turn: number
  readonly width: number; readonly height: number
  readonly text: string; readonly ink: string
}

/** Un testo in due numeri interi, un segno dopo l'altro. */
export function packed(text: string): readonly [number, number] {
  const both: [number, number] = [0, 0], signs = [...text]
  if (signs.length > MOST) throw new RangeError(`«${text}» ha più di ${MOST} segni`)
  signs.forEach((sign, i) => {
    const which = SIGNS.indexOf(sign)
    if (which < 0) throw new RangeError(`«${text}»: il segno «${sign}» non si può scrivere`)
    both[Math.floor(i / EACH)] |= (which + 1) << (BITS * (i % EACH))
  })
  return both
}
/** Quanto è grande il carattere, in metri, perché il testo riempia il suo riquadro. `long`: quanto è lungo con il carattere grande 1. */
export const fontFor = ({ width, height }: Pick<Writing, 'width' | 'height'>, long: number): number => Math.min((height * HIGH) / CAPITALS, (width * WIDE) / long)

const float = (value: number): string => value.toFixed(5)
const recipeFor = (signs: Layers, wide: readonly number[]): Recipe => ({
  name: 'digits', uniforms: { uSigns: { value: signs.texture }, uWide: { value: [0, ...wide] } },
  passes: `uniform mediump sampler2DArray uSigns; uniform float uWide[${SIGNS.length + 1}]; varying vec2 vAt; flat varying vec2 vFont; flat varying uvec2 vText;`,
  // vFont: quanto è grande il carattere e quanto è lungo il testo; vAt: dove cade il punto, contato in caratteri dal mezzo del testo
  head: 'attribute vec4 aSpot; attribute vec4 aCard; attribute uvec2 aText; attribute vec3 aInk;',
  start: 'float row = 0.0; vText = aText; vFont = aCard.zw; vAt = position.xy * aCard.xy / aCard.z;',
  normal: 'objectNormal.xz = turned(objectNormal.xz, aSpot.w);',
  place: 'transformed.xy *= aCard.xy; transformed.xz = turned(transformed.xz, aSpot.w); transformed += aSpot.xyz;',
  after: 'vPaint = aInk; vFinish = vec4(0.6, 0.0, 0.0, 0.0); vShade = 1.0;',
  drawn: /* glsl */ `
    float along = vAt.x + vFont.y * 0.5, from = 0.0, here = 0.0; int sign = 0;
    for (int i = 0; i < ${MOST}; i++) {
      int one = int((i < ${EACH} ? vText.x >> uint(${BITS} * i) : vText.y >> uint(${BITS} * (i - ${EACH}))) & 31u);
      if (one == 0) break;
      if (along >= from) { sign = one; here = from; }
      from += uWide[one];
    }
    /* quanto è fitta la scrittura si misura sul testo intero: fra un segno e l'altro il posto nello strato salta */
    vec2 flow = vec2(along, ${float(-CAPITALS / 2)} - vAt.y) * ${float(FONT)};
    vec2 dx = dFdx(flow), dy = dFdy(flow);
    diffuseColor.a = sign == 0 || along > from ? 0.0 : textureGrad(uSigns, vec3(flow.x - here * ${float(FONT)} + ${float(FROM)}, flow.y + ${float(LINE)}, float(sign - 1)), dx, dy).a;
    if (diffuseColor.a < 0.01) discard;`,
})

const START = 32

export class Digits {
  readonly mesh: Mesh<InstancedBufferGeometry>
  private readonly signs: Layers
  /** Quanto è largo ogni segno, con il carattere grande 1. */
  private readonly wide: readonly number[]
  private store = storeFor(START)

  constructor(gl: WebGLRenderer, wardrobe: Wardrobe) {
    const pen = document.createElement('canvas').getContext('2d')
    if (!pen) throw new Error('questo browser non dà un canvas')
    pen.font = fontOf(SIDE)
    this.wide = SIGNS.map((sign) => pen.measureText(sign).width / SIDE)
    this.signs = new Layers(gl, SIDE, SIGNS.length)
    this.signs.draw((paint, layer) => {
      paint.font = fontOf(SIDE * FONT)
      paint.fillStyle = '#fff'
      paint.textBaseline = 'alphabetic'
      paint.fillText(SIGNS[layer], SIDE * FROM, SIDE * LINE)
    })
    const plane = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry()
    for (const name of ['position', 'normal']) geometry.setAttribute(name, plane.getAttribute(name))
    geometry.setIndex(plane.getIndex())
    geometry.instanceCount = 0
    this.mesh = new Mesh(geometry, wardrobe.written(recipeFor(this.signs, this.wide)))
    this.mesh.matrixAutoUpdate = this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.fit()
  }
  private fit(): void { for (const [name, attribute] of Object.entries(this.store)) this.mesh.geometry.setAttribute(name, attribute) }

  /** Questi testi, al posto di quelli di prima. */
  show(writings: readonly Writing[]): void {
    const { geometry } = this.mesh
    if (writings.length > this.store.aSpot.count) {
      // un attributo più grande è un attributo nuovo: quello vecchio va liberato con la forma
      geometry.dispose()
      this.store = storeFor(writings.length * 2)
      this.fit()
    }
    const { aSpot, aCard, aText, aInk } = this.store, ink = new Color()
    writings.forEach((one, i) => {
      const long = [...one.text].reduce((sum, sign) => sum + this.wide[SIGNS.indexOf(sign)], 0)
      aSpot.setXYZW(i, one.x, one.y, one.z, one.turn)
      aCard.setXYZW(i, one.width, one.height, fontFor(one, long), long)
      aText.setXY(i, ...packed(one.text))
      ink.set(one.ink)
      aInk.setXYZ(i, ink.r, ink.g, ink.b)
    })
    for (const attribute of Object.values(this.store)) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, writings.length * attribute.itemSize)
      attribute.needsUpdate = true
    }
    geometry.instanceCount = writings.length
    this.mesh.visible = writings.length > 0
  }
  dispose(): void { this.signs.dispose(); this.mesh.geometry.dispose() }
}

/** I numeri di ogni testo, con posto per `count`. */
function storeFor(count: number): Readonly<Record<'aSpot' | 'aCard' | 'aText' | 'aInk', InstancedBufferAttribute>> {
  const made = (numbers: Float32Array | Uint32Array, size: number): InstancedBufferAttribute => { const one = new InstancedBufferAttribute(numbers, size); one.setUsage(DynamicDrawUsage); return one }
  return { aSpot: made(new Float32Array(count * 4), 4), aCard: made(new Float32Array(count * 4), 4), aText: made(new Uint32Array(count * 2), 2), aInk: made(new Float32Array(count * 3), 3) }
}
