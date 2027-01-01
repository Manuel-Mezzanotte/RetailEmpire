// Il disegno sulla scheda grafica (docs/tecnica/negozio-3d.md, 2 e 8): crea il contesto, segue la finestra e la telecamera, avvisa se la
// scheda si ferma e quando torna.
import { Camera as Eye, Color, NeutralToneMapping, PCFShadowMap, PMREMGenerator, Scene, Vector3, WebGLRenderer } from 'three'
import type { Texture } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { WorldEvent } from '../shared/world'
import type { Camera } from './camera'
import { FIELD_OF_VIEW } from './camera'
import type { Level } from './quality'
import { densityFor } from './quality'
import { report } from './report'

const HALF_FIELD = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
/** Ciò che è più vicino o più lontano di così non si disegna: dipende da quanto è lontana la telecamera. */
const NEAREST = 0.1, FARTHEST = 320
/** Oltre il prato, se mai si vedesse. */
const SKY = '#cfd8dc'
const REFLECTIONS = 0.3

/** La scheda grafica, regolata come serve al negozio: chi disegna altrove, come lo studio delle miniature, ha gli stessi colori. */
export function startCard(canvas: HTMLCanvasElement, alpha: boolean): WebGLRenderer {
  const gl = new WebGLRenderer({ canvas, alpha, antialias: true, stencil: true, powerPreference: 'high-performance' })
  gl.toneMapping = NeutralToneMapping
  gl.shadowMap.type = PCFShadowMap
  gl.shadowMap.autoUpdate = false
  gl.info.autoReset = false
  return gl
}
/** I riflessi di una stanza chiara, che si vedono su ciò che è lucido. */
export function roomReflections(gl: WebGLRenderer): Texture {
  const maker = new PMREMGenerator(gl), room = new RoomEnvironment(), { texture } = maker.fromScene(room, 0.04)
  room.dispose()
  maker.dispose()
  return texture
}
/** Come si chiama la scheda grafica. Firefox lo dice subito, gli altri browser a parte: per loro il nome solito è uguale per tutte. */
function cardName(gl: WebGLRenderer): string {
  const context = gl.getContext(), apart = context.getExtension('WEBGL_debug_renderer_info')
  return String(context.getParameter(apart ? apart.UNMASKED_RENDERER_WEBGL : context.RENDERER))
}
/** Mette i riflessi in una scena, o li toglie. */
export function reflectIn(scene: Scene, reflections: Texture | null): void {
  scene.environment = reflections
  scene.environmentIntensity = REFLECTIONS
}

export class Renderer {
  readonly scene = new Scene()
  readonly gl: WebGLRenderer
  private readonly eye = new Eye()
  private reflections: Texture | null = null
  private size = { width: 1, height: 1 }
  private resized = true
  private level: Level
  /** Il nome della scheda, chiesto finché risponde, e quante volte si è fermata: è ciò che serve per capire un guasto (docs/TECNICA.md, 8). */
  readonly card: string
  private losses = 0

  constructor(private readonly canvas: HTMLCanvasElement, private readonly camera: Camera, level: Level, private readonly tell: (event: WorldEvent) => void) {
    this.level = level
    this.gl = startCard(canvas, false)
    this.card = cardName(this.gl)
    this.scene.background = new Color(SKY)
    this.scene.matrixWorldAutoUpdate = true
    // le sue matrici le scrive solo `lookThrough`
    this.eye.matrixWorldAutoUpdate = false
    canvas.addEventListener('webglcontextlost', this.onLost)
    canvas.addEventListener('webglcontextrestored', this.onBack)
    this.setLevel(level)
  }
  private readonly onLost = (event: Event): void => {
    // così il browser prova a ridare la scheda
    event.preventDefault()
    this.losses++
    report(new Error(`scheda grafica ferma per la ${this.losses}ª volta: ${this.card}`))
    this.tell({ is: 'lost' })
  }
  private readonly onBack = (): void => {
    this.reflections?.dispose()
    this.reflections = null
    this.setLevel(this.level)
    this.tell({ is: 'back' })
  }

  setLevel(level: Level): void {
    this.level = level
    this.gl.shadowMap.enabled = level.shadow > 0
    if (level.reflections) this.reflections ??= roomReflections(this.gl)
    reflectIn(this.scene, level.reflections ? this.reflections : null)
    this.resized = true
  }

  resize(width: number, height: number): void {
    this.size = { width, height }
    this.resized = true
  }

  /** Un fotogramma. La tela si ridimensiona qui, non prima: cambiandola la si svuota, e per un attimo si vedrebbe bianco. */
  draw(shadows: boolean): void {
    if (this.resized) {
      this.resized = false
      this.gl.setPixelRatio(densityFor(this.level, window.devicePixelRatio, this.size.width, this.size.height))
      this.gl.setSize(this.size.width, this.size.height, false)
    }
    this.aim()
    this.gl.shadowMap.needsUpdate = shadows
    this.gl.info.reset()
    this.gl.render(this.scene, this.eye)
  }

  /** Prepara gli shader di tutto ciò che è nella scena, anche di ciò che adesso è nascosto. */
  warm(): void {
    this.aim()
    this.gl.compile(this.scene, this.eye)
  }

  /** Mette l'occhio di three.js dove dice la nostra telecamera. */
  aim(): void {
    lookThrough(this.eye, this.camera, this.size.width, this.size.height)
  }

  /** Quello che la tela mostra adesso, disegnato di nuovo: chi la copia deve farlo subito, prima che il browser la svuoti. */
  get picture(): HTMLCanvasElement { return this.canvas }
  /** Leggere un punto della tela costringe la scheda a finire: è l'unico modo sicuro di aspettarla. */
  wait(): void {
    const gl = this.gl.getContext()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  }
  get stopped(): boolean { return this.gl.getContext().isContextLost() }

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onBack)
    this.reflections?.dispose()
    this.gl.dispose()
    // Senza, la scheda grafica resta occupata finché il browser non fa pulizia. Se la tela è ancora nella pagina può servire a un altro
    // negozio: una scheda fermata apposta non riparte da sola.
    if (!this.canvas.isConnected) this.gl.forceContextLoss()
  }
}

const from = new Vector3(), to = new Vector3(), UP = new Vector3(0, 1, 0)
/** La prospettiva di `camera`, scritta nelle matrici di three.js. */
export function lookThrough(eye: Eye, camera: Camera, width: number, height: number): void {
  const { x, y, z } = camera.eye(), { distance } = camera.view
  const near = Math.min(2, Math.max(0.3, distance * NEAREST)), far = distance + FARTHEST, up = HALF_FIELD * near, right = (up * width) / height
  // non con `eye.lookAt`: guarderebbe dal posto del fotogramma prima
  eye.matrixWorld.lookAt(from.set(x, y, z), to.set(camera.view.x, 0, camera.view.z), UP).setPosition(from)
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert()
  eye.projectionMatrix.makePerspective(-right, right, up, -up, near, far)
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
}
