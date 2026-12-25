// I segni per terra, tutti in una chiamata: la macchia d'ombra sotto le persone, l'anello e la strada del proprietario (AS-88), il
// cerchietto di dove lo si è mandato (SC-38). Ogni segno è un rettangolo piatto, e lo shader ci disegna dentro la sua forma.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'

const SHAPES = { blob: 0, ring: 1, dash: 2, circle: 3 } as const
export interface Mark {
  readonly shape: keyof typeof SHAPES
  readonly x: number; readonly z: number; readonly turn?: number
  /** Metri: di lato, e nel verso in cui guarda. */
  readonly width: number; readonly length: number
  readonly alpha: number
}
/** L'azzurro del proprietario, che non usa nessun altro, e il filo scuro che lo stacca dal pavimento chiaro (AS-88). */
const OWNER = '#3fe0ea', EDGE = '#103536'
/** A quanto da terra: sopra le strisce del piazzale, sotto le suole. */
const HIGH = 0.012
const START = 64

const VERTEX = /* glsl */ `
attribute vec4 aSpot; attribute vec4 aLook;
varying vec2 vAt; varying vec2 vSize; flat varying int vShape; varying float vAlpha;
void main() {
  vec2 size = aLook.xy, p = position.xz * size; float c = cos(aSpot.z), s = sin(aSpot.z);
  vAt = p; vSize = size * 0.5; vShape = int(aSpot.w + 0.5); vAlpha = aLook.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(aSpot.x + c * p.x + s * p.y, ${HIGH}, aSpot.y + c * p.y - s * p.x, 1.0);
}`
const FRAGMENT = /* glsl */ `
varying vec2 vAt; varying vec2 vSize; flat varying int vShape; varying float vAlpha;
uniform vec3 uOwner; uniform vec3 uEdge;
void main() {
  float away = length(vAt / vSize), soft = fwidth(away);
  if (vShape == ${SHAPES.blob}) { float dark = 1.0 - smoothstep(0.15, 1.0, away); gl_FragColor = vec4(0.03, 0.05, 0.06, dark * vAlpha); }
  else if (vShape == ${SHAPES.dash}) {
    vec2 out2 = abs(vAt) - vSize + 0.03; float edge = max(out2.x, out2.y), thin = fwidth(edge);
    gl_FragColor = vec4(mix(uOwner, uEdge, smoothstep(-thin, thin, edge + 0.004)), (1.0 - smoothstep(0.03 - thin, 0.03, edge)) * vAlpha);
  } else {
    /* un anello, con il filo scuro dentro e fuori */
    float middle = abs(away - 0.84), wide = 0.09, line = 0.05;
    gl_FragColor = vec4(mix(uOwner, uEdge, smoothstep(wide - soft, wide + soft, middle)), (1.0 - smoothstep(wide + line - soft, wide + line + soft, middle)) * vAlpha);
  }
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
}`

export class Marks {
  readonly mesh: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  private readonly material: ShaderMaterial
  private spots = new InstancedBufferAttribute(new Float32Array(START * 4), 4)
  private looks = new InstancedBufferAttribute(new Float32Array(START * 4), 4)
  private count = 0

  constructor() {
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.geometry.setAttribute('position', plane.getAttribute('position'))
    this.geometry.setIndex(plane.getIndex())
    this.material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      uniforms: { uOwner: { value: new Color(OWNER) }, uEdge: { value: new Color(EDGE) } },
    })
    this.share()
    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    // subito dopo il pavimento, prima di vetri e sagome
    this.mesh.renderOrder = 1
  }
  private share(): void {
    for (const attribute of [this.spots, this.looks]) attribute.setUsage(DynamicDrawUsage)
    this.geometry.dispose()
    this.geometry.setAttribute('aSpot', this.spots)
    this.geometry.setAttribute('aLook', this.looks)
  }

  clear(): void { this.count = 0 }
  add({ shape, x, z, turn = 0, width, length, alpha }: Mark): void {
    if (this.count === this.spots.count) {
      const bigger = (old: InstancedBufferAttribute): InstancedBufferAttribute => { const next = new Float32Array(old.array.length * 2); next.set(old.array); return new InstancedBufferAttribute(next, 4) }
      this.spots = bigger(this.spots)
      this.looks = bigger(this.looks)
      this.share()
    }
    this.spots.setXYZW(this.count, x, z, turn, SHAPES[shape])
    this.looks.setXYZW(this.count, width, length, alpha, 0)
    this.count++
  }
  done(): void {
    this.geometry.instanceCount = this.count
    this.mesh.visible = this.count > 0
    for (const attribute of [this.spots, this.looks]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, this.count * 4)
      attribute.needsUpdate = true
    }
  }
  dispose(): void { this.geometry.dispose(); this.material.dispose() }
}

/** I trattini di una strada, un pezzo dopo l'altro: dove stanno, da che parte guardano e quanto sono lunghi. Contano dall'arrivo, così stanno fermi mentre lui cammina. */
export function dashes(points: readonly { readonly x: number; readonly z: number }[], long: number, gap: number): { x: number; z: number; turn: number; length: number }[] {
  const out: { x: number; z: number; turn: number; length: number }[] = []
  /** Quanta strada c'è già dall'arrivo. */
  let gone = 0
  for (let i = points.length - 1; i > 0; i--) {
    const from = points[i], to = points[i - 1], way = Math.hypot(to.x - from.x, to.z - from.z)
    if (way < 1e-6) continue
    const x = (to.x - from.x) / way, z = (to.z - from.z) / way, turn = Math.atan2(x, z)
    for (let k = Math.floor(gone / (long + gap)); k * (long + gap) < gone + way; k++) {
      const start = Math.max(0, k * (long + gap) - gone), end = Math.min(way, k * (long + gap) + long - gone)
      if (end - start > 0.02) out.push({ x: from.x + (x * (start + end)) / 2, z: from.z + (z * (start + end)) / 2, turn, length: end - start })
    }
    gone += way
  }
  return out
}
