// Come si disegnano le icone sopra gli arredi (docs/tecnica/negozio-3d.md, 4.5): un riquadro con la punta in giù, sempre grande uguale e davanti a
// tutto. Il riquadro lo fa lo shader; il disegno dentro è uno strato di una texture. Una chiamata sola per tutte.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'
import type { WebGLRenderer } from 'three'
import type { Drawn, Placed } from './icons'
import { BODY, TAIL } from './icons'
import { Layers } from './layers'

/** Il giallo di ciò che manca, il chiaro di una cosa nuova da montare: come i segni degli avvisi, «!» e «i» (SC-131). */
const MISSING = '#ffc24d', NEW = '#bfe3f5', INK = '#103536'
/** Quante se ne vedono al massimo: gli arredi di un negozio pieno sono meno. */
const COUNT = 512
/** Misure in punti: lo spigolo tondo, il bordo bianco, metà della base della punta e fin dove può stare il suo mezzo, e lo spazio intorno per l'ombra. */
const ROUND = 11, EDGE = 2.5, BASE = 7, BASE_AT = 3, AROUND = 8

type Pen = CanvasRenderingContext2D
/** I disegni, in un quadrato di 24: pieni e con poche forme, perché si riconoscano da lontano. */
const DRAWINGS: Record<Drawn, { readonly fill: string; readonly paint: (pen: Pen) => void }> = {
  // qualcuno aspetta: una testa e le spalle
  unserved: { fill: MISSING, paint: (pen) => {
    pen.beginPath(); pen.arc(12, 7.4, 4.6, 0, Math.PI * 2); pen.fill()
    pen.beginPath(); pen.moveTo(3.4, 21.4); pen.bezierCurveTo(3.4, 16.6, 6.8, 13.6, 12, 13.6); pen.bezierCurveTo(17.2, 13.6, 20.6, 16.6, 20.6, 21.4); pen.closePath(); pen.fill()
  } },
  // una scatola aperta, e dentro niente
  empty: { fill: MISSING, paint: (pen) => {
    pen.beginPath(); pen.moveTo(4, 11.4); pen.lineTo(20, 11.4); pen.lineTo(20, 20.2); pen.arcTo(20, 21.4, 18.8, 21.4, 1.2); pen.lineTo(5.2, 21.4); pen.arcTo(4, 21.4, 4, 20.2, 1.2); pen.closePath(); pen.fill()
    pen.lineWidth = 2.2; pen.lineCap = pen.lineJoin = 'round'
    pen.beginPath(); pen.moveTo(4.6, 11.6); pen.lineTo(1.6, 6.6); pen.moveTo(19.4, 11.6); pen.lineTo(22.4, 6.6); pen.moveTo(5, 11.4); pen.lineTo(8, 6); pen.lineTo(16, 6); pen.lineTo(19, 11.4); pen.stroke()
  } },
  // una chiave fissa
  build: { fill: NEW, paint: (pen) => {
    pen.lineCap = 'round'; pen.lineWidth = 5
    pen.beginPath(); pen.moveTo(5.2, 18.8); pen.lineTo(13.6, 10.4); pen.stroke()
    pen.beginPath(); pen.arc(15.8, 8.2, 6.4, 0, Math.PI * 2); pen.fill()
    pen.globalCompositeOperation = 'destination-out'
    pen.lineCap = 'butt'; pen.lineWidth = 4.8
    pen.beginPath(); pen.moveTo(16.2, 7.8); pen.lineTo(24, 0); pen.stroke()
    pen.beginPath(); pen.arc(5.4, 18.6, 1.1, 0, Math.PI * 2); pen.fill()
  } },
}
const NAMES = Object.keys(DRAWINGS) as Drawn[]
/** Quanto è grande il disegno nel riquadro, in punti. */
const DRAWN = 25

const VERTEX = /* glsl */ `
attribute vec4 aBody; attribute vec4 aTip; uniform vec2 uView; uniform float uDensity; uniform vec3 uFills[${NAMES.length}];
varying vec2 vAt; flat varying float vTail; flat varying float vLayer; flat varying float vAlpha; flat varying vec3 vFill;
void main() {
  /* il punto del riquadro, dal suo mezzo e in punti della pagina: intorno c'è lo spazio per l'ombra, sotto anche per la punta */
  vAt = mix(vec2(-${BODY / 2 + AROUND}.0), vec2(${BODY / 2 + AROUND}.0, ${BODY / 2 + TAIL + AROUND}.0), vec2(position.x, 1.0 - position.y));
  vec2 middle = aBody.xy + ${BODY / 2}.0;
  vTail = aTip.x - middle.x; vLayer = aBody.z; vAlpha = aTip.z; vFill = uFills[int(aBody.z + 0.5)];
  /* cresce dalla punta */
  vec2 at = (aTip.xy + (middle + vAt - aTip.xy) * aBody.w) * uDensity;
  gl_Position = vec4(at.x / uView.x * 2.0 - 1.0, 1.0 - at.y / uView.y * 2.0, 0.0, 1.0);
}`
const FRAGMENT = /* glsl */ `
uniform mediump sampler2DArray uDrawings; uniform vec3 uInk; uniform float uDensity;
varying vec2 vAt; flat varying float vTail; flat varying float vLayer; flat varying float vAlpha; flat varying vec3 vFill;
/* quanto si è lontani dal bordo: meno di 0 dentro */
float edge(vec2 at) {
  vec2 corner = abs(at) - ${BODY / 2 - ROUND}.0;
  float body = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - ${ROUND}.0;
  /* la punta: si stringe andando in giù, e se il riquadro si è scostato si piega verso il suo arredo */
  float down = max((at.y - ${BODY / 2}.0) / ${TAIL}.0, 0.0), axis = mix(clamp(vTail, -${BASE_AT}.0, ${BASE_AT}.0), vTail, down);
  float tail = max((abs(at.x - axis) - ${BASE}.0 * (1.0 - down)) * ${(TAIL / Math.hypot(TAIL, BASE)).toFixed(3)}, ${BODY / 2 - 6}.0 - at.y);
  return min(body, tail);
}
void main() {
  float out_ = edge(vAt), soft = 0.5 / uDensity;
  float card = smoothstep(soft, -soft, out_), inside = smoothstep(soft, -soft, out_ + ${EDGE});
  float shadow = 0.34 * smoothstep(${AROUND - 2}.0, -2.0, edge(vAt - vec2(0.0, 1.5)));
  float ink = texture(uDrawings, vec3(vAt / ${DRAWN}.0 + 0.5, vLayer)).a * step(max(abs(vAt.x), abs(vAt.y)), ${DRAWN / 2});
  vec3 color = mix(mix(vec3(1.0), vFill, inside), uInk, ink);
  float alpha = card + shadow * (1.0 - card);
  gl_FragColor = vec4(mix(uInk, color, card / max(alpha, 0.001)), alpha * vAlpha);
  #include <colorspace_fragment>
}`

export class IconCards {
  readonly mesh: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  private readonly material: ShaderMaterial
  private readonly bodies = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4)
  private readonly tips = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4)
  private layers: Layers | null = null
  /** Punti veri per ogni punto della pagina: se cambia, i disegni si rifanno. */
  private density = 0

  constructor(private readonly gl: WebGLRenderer) {
    const plane = new PlaneGeometry(1, 1).translate(0.5, 0.5, 0)
    this.geometry.setAttribute('position', plane.getAttribute('position'))
    this.geometry.setIndex(plane.getIndex())
    for (const [name, attribute] of [['aBody', this.bodies], ['aTip', this.tips]] as const) this.geometry.setAttribute(name, attribute.setUsage(DynamicDrawUsage))
    this.geometry.instanceCount = 0
    this.material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uView: { value: new Vector2() }, uDensity: { value: 1 }, uDrawings: { value: null }, uInk: { value: new Color(INK) }, uFills: { value: NAMES.map((name) => new Color(DRAWINGS[name].fill)) } },
    })
    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.matrixAutoUpdate = this.mesh.visible = this.mesh.frustumCulled = false
    // davanti a tutto, ma sotto le scritte
    this.mesh.renderOrder = 39
  }

  /** Le icone di questo fotogramma, da quella più lontana. */
  show(icons: readonly Placed[]): void {
    this.mesh.visible = icons.length > 0
    if (!icons.length) return
    const { uniforms } = this.material, density = this.gl.getPixelRatio(), shown = icons.slice(-COUNT)
    if (density !== this.density) this.draw(density)
    this.gl.getDrawingBufferSize(uniforms.uView.value as Vector2)
    shown.forEach(({ icon, x, y, left, top, size, alpha }, i) => { this.bodies.setXYZW(i, left, top, NAMES.indexOf(icon), size); this.tips.setXYZW(i, x, y, alpha, 0) })
    this.geometry.instanceCount = shown.length
    this.bodies.needsUpdate = this.tips.needsUpdate = true
  }
  private draw(density: number): void {
    const size = Math.ceil(DRAWN * density), { uniforms } = this.material
    this.layers?.dispose()
    this.layers = new Layers(this.gl, size, NAMES.length, size)
    this.layers.draw((pen, layer) => {
      pen.scale(size / 24, size / 24)
      pen.fillStyle = pen.strokeStyle = '#fff'
      DRAWINGS[NAMES[layer]].paint(pen)
      pen.globalCompositeOperation = 'source-over'
    })
    this.density = density
    uniforms.uDensity.value = density
    uniforms.uDrawings.value = this.layers.texture
  }
  dispose(): void { this.layers?.dispose(); this.geometry.dispose(); this.material.dispose() }
}
