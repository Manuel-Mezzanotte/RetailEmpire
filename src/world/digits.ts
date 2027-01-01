// Le cifre che il gioco scrive sugli arredi, e i cartellini del prezzo (docs/tecnica/negozio-3d.md, 4.3): tanti riquadri in una chiamata
// sola, ognuno con il suo testo. Quale segno c'è in un punto lo trova lo shader, e lo prende da una texture con uno strato per segno: così
// due segni vicini non si mescolano.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry } from 'three'
import type { Texture, WebGLRenderer } from 'three'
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

/** Un cartellino, in metri: quanto sono tondi gli angoli e quanto è alta la riga in basso. */
const ROUND = 0.009, STRIPE = 0.013
/** La sua carta. */
const PAPER = '#ffffff'

/** Un pezzo di un'etichetta: il suo strato, il centro e metà dei lati, contati da 0 a 1 sullo strato. */
export interface Cut { readonly layer: number; readonly x: number; readonly y: number; readonly halfX: number; readonly halfY: number }
/** Il foglietto su cui sta un testo (AS-37): bianco, con una riga colorata in basso. A sinistra può avere un pezzo di un'etichetta, largo così. */
export interface Card { readonly line: string; readonly cut?: Cut & { readonly width: number } }
/** Un testo in mezzo al suo riquadro: il centro, verso dove guarda, le misure in metri, il colore. Senza cartellino è scritto sull'arredo. */
export interface Writing {
  readonly x: number; readonly y: number; readonly z: number; readonly turn: number
  /** Di quanto guarda in su, in radianti. */
  readonly lean?: number
  readonly width: number; readonly height: number
  readonly text: string; readonly ink: string
  readonly card?: Card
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
/** Il posto di un testo nel suo riquadro, contato dal mezzo: sopra la riga del cartellino, e accanto al pezzo di etichetta. */
export function roomOf({ width, height, card }: Pick<Writing, 'width' | 'height' | 'card'>): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  if (!card) return { x: 0, y: 0, width, height }
  const taken = card.cut?.width ?? 0
  return { x: taken / 2, y: STRIPE / 2, width: width - taken, height: height - STRIPE }
}
/** Quanto è grande il carattere, in metri, perché il testo riempia il suo posto. `long`: quanto è lungo con il carattere grande 1. */
export const fontFor = ({ width, height }: Pick<Writing, 'width' | 'height'>, long: number): number => Math.min((height * HIGH) / CAPITALS, (width * WIDE) / long)

const float = (value: number): string => value.toFixed(5)
const recipeFor = (signs: Layers, wide: readonly number[], cuts: Texture): Recipe => ({
  name: 'digits', uniforms: { uSigns: { value: signs.texture }, uWide: { value: [0, ...wide] }, uCuts: { value: cuts }, uPaper: { value: new Color(PAPER) } },
  // vAt: dove cade il punto, contato in caratteri dal mezzo del testo; vCard: lo stesso, in metri dal mezzo del riquadro; vCut: sull'etichetta
  passes: `uniform mediump sampler2DArray uSigns; uniform mediump sampler2DArray uCuts; uniform float uWide[${SIGNS.length + 1}]; uniform vec3 uPaper;
    varying vec2 vAt; varying vec2 vCard; varying vec2 vCut; flat varying vec4 vSize; flat varying float vLong; flat varying uvec2 vText; flat varying vec4 vLine;`,
  // aCard: larghezza, altezza e di quanto guarda in su; aType: carattere, lunghezza e mezzo del testo; aLine: il colore, e se è un cartellino;
  // aLabel: lo strato dell'etichetta e quanto è largo il suo pezzo, zero se non c'è; aCut: quale pezzo
  head: `attribute vec4 aSpot; attribute vec3 aCard; attribute vec4 aType; attribute uvec2 aText; attribute vec3 aInk; attribute vec4 aLine;
    attribute vec2 aLabel; attribute vec4 aCut;`,
  start: /* glsl */ `
    float row = 0.0; vCard = position.xy * aCard.xy; vSize = vec4(aCard.xy, aLabel); vText = aText; vLine = aLine;
    vLong = aType.y; vAt = (vCard - aType.zw) / aType.x;
    vCut = aCut.xy + vec2((vCard.x + aCard.x * 0.5) / max(aLabel.y, 1e-3) - 0.5, -vCard.y / aCard.y) * 2.0 * aCut.zw;`,
  normal: 'objectNormal = vec3(0.0, sin(aCard.z), cos(aCard.z)); objectNormal.xz = turned(objectNormal.xz, aSpot.w);',
  place: /* glsl */ `
    transformed = vec3(vCard.x, vCard.y * cos(aCard.z), -vCard.y * sin(aCard.z));
    transformed.xz = turned(transformed.xz, aSpot.w); transformed += aSpot.xyz;`,
  after: 'vPaint = aInk; vFinish = vec4(0.6, 0.0, 0.0, 0.0); vShade = 1.0;',
  drawn: /* glsl */ `
    float along = vAt.x + vLong * 0.5, from = 0.0, here = 0.0; int sign = 0;
    for (int i = 0; i < ${MOST}; i++) {
      int one = int((i < ${EACH} ? vText.x >> uint(${BITS} * i) : vText.y >> uint(${BITS} * (i - ${EACH}))) & 31u);
      if (one == 0) break;
      if (along >= from) { sign = one; here = from; }
      from += uWide[one];
    }
    /* quanto è fitta la scrittura si misura sul testo intero: fra un segno e l'altro il posto nello strato salta */
    vec2 flow = vec2(along, ${float(-CAPITALS / 2)} - vAt.y) * ${float(FONT)};
    vec2 dx = dFdx(flow), dy = dFdy(flow);
    float written = sign == 0 || along > from ? 0.0 : textureGrad(uSigns, vec3(flow.x - here * ${float(FONT)} + ${float(FROM)}, flow.y + ${float(LINE)}, float(sign - 1)), dx, dy).a;
    /* il cartellino: gli angoli tondi, la riga, il pezzo di etichetta. Ogni sfumatura è larga un punto dello schermo, e si misura fuori dagli if */
    vec2 corner = abs(vCard) - vSize.xy * 0.5 + ${float(ROUND)}, thin = max(fwidth(vCard), 1e-5);
    float past = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - ${float(ROUND)}, soft = max(fwidth(past), 1e-5);
    vec3 cut = texture(uCuts, vec3(vCut, vSize.z)).rgb;
    if (vLine.a < 0.5) diffuseColor.a = written;
    else {
      vec3 paper = mix(vLine.rgb, uPaper, clamp((vCard.y + vSize.y * 0.5 - ${float(STRIPE)}) / thin.y + 0.5, 0.0, 1.0));
      if (vSize.w > 0.0) paper = mix(cut, paper, clamp((vCard.x + vSize.x * 0.5 - vSize.w) / thin.x + 0.5, 0.0, 1.0));
      diffuseColor = vec4(mix(paper, vPaint, written), clamp(0.5 - past / soft, 0.0, 1.0));
    }
    if (diffuseColor.a < 0.01) discard;`,
})

const START = 32

export class Digits {
  readonly mesh: Mesh<InstancedBufferGeometry>
  private readonly signs: Layers
  /** Quanto è largo ogni segno, con il carattere grande 1. */
  private readonly wide: readonly number[]
  private store = storeFor(START)

  /** `cuts`: le etichette da cui vengono i quadrati dei cartellini. */
  constructor(gl: WebGLRenderer, wardrobe: Wardrobe, cuts: Texture) {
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
    this.mesh = new Mesh(geometry, wardrobe.written(recipeFor(this.signs, this.wide, cuts)))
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
    const { aSpot, aCard, aType, aText, aInk, aLine, aLabel, aCut } = this.store, color = new Color()
    writings.forEach((one, i) => {
      const long = [...one.text].reduce((sum, sign) => sum + this.wide[SIGNS.indexOf(sign)], 0), room = roomOf(one), cut = one.card?.cut
      aSpot.setXYZW(i, one.x, one.y, one.z, one.turn)
      aCard.setXYZ(i, one.width, one.height, one.lean ?? 0)
      aType.setXYZW(i, long ? fontFor(room, long) : 1, long, room.x, room.y)
      aText.setXY(i, ...packed(one.text))
      color.set(one.ink)
      aInk.setXYZ(i, color.r, color.g, color.b)
      color.set(one.card?.line ?? one.ink)
      aLine.setXYZW(i, color.r, color.g, color.b, one.card ? 1 : 0)
      aLabel.setXY(i, cut?.layer ?? 0, cut?.width ?? 0)
      aCut.setXYZW(i, cut?.x ?? 0, cut?.y ?? 0, cut?.halfX ?? 0, cut?.halfY ?? 0)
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

/** Quanti numeri ha ogni testo. Quelli di `aText` sono interi. */
const EACH_HAS = { aSpot: 4, aCard: 3, aType: 4, aText: 2, aInk: 3, aLine: 4, aLabel: 2, aCut: 4 } as const
/** I numeri di ogni testo, con posto per `count`. */
function storeFor(count: number): Readonly<Record<keyof typeof EACH_HAS, InstancedBufferAttribute>> {
  const made = (name: keyof typeof EACH_HAS): InstancedBufferAttribute => {
    const size = EACH_HAS[name], one = new InstancedBufferAttribute(name === 'aText' ? new Uint32Array(count * size) : new Float32Array(count * size), size)
    one.setUsage(DynamicDrawUsage)
    return one
  }
  return { aSpot: made('aSpot'), aCard: made('aCard'), aType: made('aType'), aText: made('aText'), aInk: made('aInk'), aLine: made('aLine'), aLabel: made('aLabel'), aCut: made('aCut') }
}
