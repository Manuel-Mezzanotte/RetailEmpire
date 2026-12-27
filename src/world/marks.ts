// I segni per terra, tutti in una chiamata: la macchia d'ombra sotto le persone e sotto il camion, l'anello e la strada del proprietario (AS-88), il
// cerchietto di dove lo si è mandato (SC-38), il rettangolo e la freccia sotto una sagoma (AS-101). Ogni segno è un rettangolo piatto, e lo
// shader ci disegna dentro la sua forma.
import { Color, DynamicDrawUsage, GreaterDepth, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { GHOST_COLORS } from './ghosts'

const SHAPES = { blob: 0, ring: 1, dash: 2, circle: 3, spot: 4, arrow: 5, shade: 6, room: 7 } as const
const TINTED = { owner: 0, yes: 1, no: 2, coming: 3 } as const
export interface Mark {
  readonly shape: keyof typeof SHAPES
  readonly x: number; readonly z: number; readonly turn?: number
  /** Metri: di lato, e nel verso in cui guarda. */
  readonly width: number; readonly length: number
  readonly alpha: number
  /** Senza, l'azzurro del proprietario. */
  readonly tint?: keyof typeof TINTED
}
/** L'azzurro del proprietario, che non usa nessun altro, e il filo scuro che lo stacca dal pavimento chiaro (AS-88). */
const OWNER = '#3fe0ea', EDGE = '#103536'
/** A quanto da terra: sopra le strisce del piazzale, sotto le suole. */
const HIGH = 0.012
const START = 64

const VERTEX = /* glsl */ `
attribute vec4 aSpot; attribute vec3 aLook;
varying vec2 vAt; varying vec2 vSize; flat varying int vShape; flat varying int vTint; varying float vAlpha;
void main() {
  vec2 size = aLook.xy, p = position.xz * size; float c = cos(aSpot.z), s = sin(aSpot.z);
  vAt = p; vSize = size * 0.5; vShape = int(aSpot.w + 0.5) % 8; vTint = int(aSpot.w + 0.5) / 8; vAlpha = aLook.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(aSpot.x + c * p.x + s * p.y, ${HIGH}, aSpot.y + c * p.y - s * p.x, 1.0);
}`
const FRAGMENT = /* glsl */ `
varying vec2 vAt; varying vec2 vSize; flat varying int vShape; flat varying int vTint; varying float vAlpha;
uniform vec3 uTints[4]; uniform vec3 uEdge;
void main() {
  #ifdef HIDDEN
  if (vShape != ${SHAPES.room} || vTint != ${TINTED.no}) discard;
  #endif
  vec3 tint = uTints[vTint];
  float away = length(vAt / vSize), soft = fwidth(away);
  if (vShape == ${SHAPES.blob}) { float dark = 1.0 - smoothstep(0.15, 1.0, away); gl_FragColor = vec4(0.03, 0.05, 0.06, dark * vAlpha); }
  else if (vShape == ${SHAPES.shade}) {
    /* scura fino a mezzo metro dal bordo, poi sfuma, con gli angoli tondi */
    float dark = 1.0 - smoothstep(0.0, 1.0, length(max(abs(vAt) - vSize + 0.5, 0.0)) / 0.5); gl_FragColor = vec4(0.03, 0.05, 0.06, dark * vAlpha);
  } else if (vShape == ${SHAPES.dash}) {
    vec2 out2 = abs(vAt) - vSize + 0.03; float edge = max(out2.x, out2.y), thin = fwidth(edge);
    gl_FragColor = vec4(mix(tint, uEdge, smoothstep(-thin, thin, edge + 0.004)), (1.0 - smoothstep(0.03 - thin, 0.03, edge)) * vAlpha);
  } else if (vShape == ${SHAPES.spot}) {
    /* il bordo pieno, dentro appena colorato */
    vec2 in2 = vSize - abs(vAt); float edge = min(in2.x, in2.y), thin = fwidth(edge);
    gl_FragColor = vec4(tint, mix(0.95, 0.4, smoothstep(0.05 - thin, 0.05 + thin, edge)) * vAlpha);
  } else if (vShape == ${SHAPES.room}) {
    /* gli angoli tondi e un filo di bordo. Dove va bene è quasi bianca */
    vec2 out2 = abs(vAt) - vSize + 0.1; float edge = length(max(out2, 0.0)) + min(max(out2.x, out2.y), 0.0) - 0.1, thin = fwidth(edge), line = smoothstep(-0.035 - thin, -0.035 + thin, edge);
    bool good = vTint == ${TINTED.yes};
    gl_FragColor = vec4(good ? mix(tint, vec3(1.0), 0.5 - 0.4 * line) : tint, (good ? mix(0.55, 0.9, line) : mix(0.5, 0.95, line)) * (1.0 - smoothstep(-thin, 0.0, edge)) * vAlpha);
  } else if (vShape == ${SHAPES.arrow}) {
    /* una punta e un gambo corto, con il filo bianco intorno */
    vec2 side = normalize(vec2(vSize.y * 1.2, vSize.x)), p = vec2(abs(vAt.x), vAt.y - vSize.y);
    float head = max(dot(p, side), -p.y - vSize.y * 1.2), stem = max(p.x - vSize.x * 0.34, max(-p.y - vSize.y * 2.0, p.y + vSize.y * 1.1));
    float edge = min(head, stem) + 0.035, thin = fwidth(edge);
    gl_FragColor = vec4(mix(tint, vec3(1.0), smoothstep(-thin, thin, edge)), (1.0 - smoothstep(0.035 - thin, 0.035, edge)) * vAlpha);
  } else {
    /* un anello, con il filo scuro dentro e fuori */
    float middle = abs(away - 0.84), wide = 0.09, line = 0.05;
    gl_FragColor = vec4(mix(tint, uEdge, smoothstep(wide - soft, wide + soft, middle)), (1.0 - smoothstep(wide + line - soft, wide + line + soft, middle)) * vAlpha);
  }
  #ifdef HIDDEN
  gl_FragColor.a *= 0.7;
  #endif
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
}`

export class Marks {
  readonly mesh: Mesh
  /** Le caselle rosse dove qualcosa le copre: di solito è proprio ciò che le occupa, e senza non si vedrebbero. */
  private readonly hidden: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  private readonly materials: readonly ShaderMaterial[]
  private spots = new InstancedBufferAttribute(new Float32Array(START * 4), 4)
  private looks = new InstancedBufferAttribute(new Float32Array(START * 3), 3)
  private count = 0

  constructor() {
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.geometry.setAttribute('position', plane.getAttribute('position'))
    this.geometry.setIndex(plane.getIndex())
    const made = {
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      uniforms: { uTints: { value: [OWNER, GHOST_COLORS.yes, GHOST_COLORS.no, GHOST_COLORS.coming].map((color) => new Color(color)) }, uEdge: { value: new Color(EDGE) } },
    }
    this.materials = [new ShaderMaterial(made), new ShaderMaterial({ ...made, defines: { HIDDEN: '' }, depthFunc: GreaterDepth })]
    this.share()
    const [mesh, hidden] = this.materials.map((material) => new Mesh(this.geometry, material))
    for (const one of [mesh, hidden]) one.frustumCulled = one.matrixAutoUpdate = false
    // subito dopo il pavimento, prima di vetri e sagome
    mesh.renderOrder = hidden.renderOrder = 1
    this.mesh = mesh.add(hidden)
    this.hidden = hidden
  }
  private share(): void {
    for (const attribute of [this.spots, this.looks]) attribute.setUsage(DynamicDrawUsage)
    this.geometry.dispose()
    this.geometry.setAttribute('aSpot', this.spots)
    this.geometry.setAttribute('aLook', this.looks)
  }

  clear(): void { this.count = 0; this.hidden.visible = false }
  add({ shape, x, z, turn = 0, width, length, alpha, tint = 'owner' }: Mark): void {
    if (this.count === this.spots.count) {
      const bigger = (old: InstancedBufferAttribute): InstancedBufferAttribute => { const next = new Float32Array(old.array.length * 2); next.set(old.array); return new InstancedBufferAttribute(next, old.itemSize) }
      this.spots = bigger(this.spots)
      this.looks = bigger(this.looks)
      this.share()
    }
    this.spots.setXYZW(this.count, x, z, turn, SHAPES[shape] + TINTED[tint] * 8)
    this.looks.setXYZ(this.count, width, length, alpha)
    if (shape === 'room' && tint === 'no') this.hidden.visible = true
    this.count++
  }
  done(): void {
    this.geometry.instanceCount = this.count
    this.mesh.visible = this.count > 0
    for (const attribute of [this.spots, this.looks]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, this.count * attribute.itemSize)
      attribute.needsUpdate = true
    }
  }
  dispose(): void { this.geometry.dispose(); for (const material of this.materials) material.dispose() }
}

/** Un tratto quasi dritto rispetto a quello prima: il seno dell'angolo. */
const STRAIGHT = 0.02
/**
 * I trattini di una strada: dove stanno e da che parte guardano, tutti interi. Ogni tratto dritto li conta dalla sua fine, mezzo vuoto e poi il
 * primo: così stanno fermi mentre lui cammina, e nelle curve non ce n'è mai uno. Le caselle sono larghe un metro: con un passo di mezzo metro
 * lo spazio è uguale dappertutto.
 */
export function dashes(points: readonly { readonly x: number; readonly z: number }[], long: number, gap: number): { x: number; z: number; turn: number }[] {
  const out: { x: number; z: number; turn: number }[] = [], each = long + gap
  const wayFrom = (from: number, to: number): readonly [x: number, z: number, way: number] => {
    const x = points[to].x - points[from].x, z = points[to].z - points[from].z, way = Math.hypot(x, z)
    return way < 1e-6 ? [0, 0, 0] : [x / way, z / way, way]
  }
  for (let end = points.length - 1; end > 0;) {
    // si torna indietro finché la strada resta dritta
    let start = end - 1
    let [x, z, way] = wayFrom(end, start)
    while (start > 0) {
      const [nextX, nextZ, next] = wayFrom(start, start - 1)
      if (next && way && (Math.abs(x * nextZ - z * nextX) > STRAIGHT || x * nextX + z * nextZ < 0)) break
      start--
      ;[x, z, way] = wayFrom(end, start)
    }
    for (let far = each / 2; far + long / 2 <= way + 1e-6; far += each) out.push({ x: points[end].x + x * far, z: points[end].z + z * far, turn: Math.atan2(x, z) })
    end = start
  }
  return out
}
