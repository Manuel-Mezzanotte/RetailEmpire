// Il disegno sulla scheda grafica (docs/tecnica/negozio-3d.md, 2 e 8): crea il contesto, segue la finestra e la telecamera, avvisa se la
// scheda si ferma e quando torna.
import { Camera as Eye, Color, NeutralToneMapping, PCFShadowMap, PMREMGenerator, Scene, WebGLRenderer } from 'three'
import type { Texture } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { WorldEvent } from '../shared/world'
import type { Camera } from './camera'
import { FIELD_OF_VIEW } from './camera'
import type { Level } from './quality'
import { densityFor } from './quality'

const HALF_FIELD = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
/** Ciò che è più vicino o più lontano di così non si disegna: dipende da quanto è lontana la telecamera. */
const NEAREST = 0.1, FARTHEST = 320
/** Oltre il prato, se mai si vedesse. */
const SKY = '#cfd8dc'
const REFLECTIONS = 0.3

export class Renderer {
  readonly scene = new Scene()
  readonly gl: WebGLRenderer
  private readonly eye = new Eye()
  private reflections: Texture | null = null
  private size = { width: 1, height: 1 }
  private resized = true
  private level: Level

  constructor(private readonly canvas: HTMLCanvasElement, private readonly camera: Camera, level: Level, private readonly tell: (event: WorldEvent) => void) {
    this.level = level
    this.gl = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' })
    this.gl.toneMapping = NeutralToneMapping
    this.gl.shadowMap.type = PCFShadowMap
    this.gl.shadowMap.autoUpdate = false
    this.gl.info.autoReset = false
    this.scene.background = new Color(SKY)
    this.scene.matrixWorldAutoUpdate = true
    this.eye.matrixAutoUpdate = false
    canvas.addEventListener('webglcontextlost', this.onLost)
    canvas.addEventListener('webglcontextrestored', this.onBack)
    this.setLevel(level)
  }
  private readonly onLost = (event: Event): void => {
    // così il browser prova a ridare la scheda
    event.preventDefault()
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
    if (level.reflections && !this.reflections) {
      const maker = new PMREMGenerator(this.gl), room = new RoomEnvironment()
      this.reflections = maker.fromScene(room, 0.04).texture
      room.dispose()
      maker.dispose()
    }
    this.scene.environment = level.reflections ? this.reflections : null
    this.scene.environmentIntensity = REFLECTIONS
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

  /** Mette l'occhio di three.js dove dice la nostra telecamera. Il centro può stare di lato: una scheda aperta copre parte dello schermo. */
  aim(): void {
    lookThrough(this.eye, this.camera, this.size.width, this.size.height)
  }

  /** Quello che la tela mostra adesso, disegnato di nuovo: chi la copia deve farlo subito, prima che il browser la svuoti. */
  get picture(): HTMLCanvasElement { return this.canvas }

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onBack)
    this.reflections?.dispose()
    this.gl.dispose()
  }
}

/** La prospettiva di `camera`, scritta nelle matrici di three.js. */
export function lookThrough(eye: Eye, camera: Camera, width: number, height: number): void {
  const { x, y, z } = camera.eye(), { distance } = camera.view
  const near = Math.min(2, Math.max(0.3, distance * NEAREST)), far = distance + FARTHEST, point = (HALF_FIELD * near * 2) / height
  eye.position.set(x, y, z)
  // si guarda il punto del pavimento al centro della parte libera dello schermo
  eye.up.set(0, 1, 0)
  eye.lookAt(camera.view.x, 0, camera.view.z)
  eye.updateMatrix()
  eye.matrixWorld.copy(eye.matrix)
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert()
  eye.matrixWorldNeedsUpdate = false
  eye.projectionMatrix.makePerspective(-camera.centerX * point, (width - camera.centerX) * point, camera.centerY * point, (camera.centerY - height) * point, near, far)
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
}
