// Sole, cielo e ombre (docs/tecnica/negozio-3d.md, 5.3). Nella fase 1 è sempre giorno e il sole sta fermo (AS-60).
import { DirectionalLight, Group, HemisphereLight, Matrix4, Vector3 } from 'three'
import type { Area } from './grid'
import type { Level } from './quality'

const SUN = '#fff3df', SUN_POWER = 2
/** Da dove arriva il sole. */
export const SUN_FROM = new Vector3(-18, 42, 24).normalize()
const SKY = '#ffffff', GROUND = '#cfc6b8'
/** Senza i riflessi della stanza la luce del cielo dev'essere più forte, altrimenti Media e Bassa vengono scure. */
const SKY_POWER = { reflections: 1.15, plain: 2.1 }
/** Quanto si vede fare ombra: il lotto, un po' intorno, e fino all'altezza dei muri. */
const AROUND = 6, TALLEST = 3.6
/** Più in là di così dal terreno l'ombra di un camion non cade mai dove le ombre si vedono. */
const REACHES = 25
/** Di quanto si arretra l'ombra perché le facce al sole non si facciano righe da sole, in metri: di più, ai piedi delle cose resta una striscia chiara. */
const BIAS = 0.005

export class Light {
  readonly group = new Group()
  private readonly sun = new DirectionalLight(SUN, SUN_POWER)
  /** Le ombre sono da rifare: è cambiato qualcosa che ne fa. */
  stale = true
  private land: Area | null = null

  constructor(private readonly level: Level) {
    const { sun } = this
    sun.castShadow = level.shadow > 0
    sun.shadow.mapSize.set(level.shadow || 1, level.shadow || 1)
    sun.shadow.radius = 2
    sun.shadow.normalBias = 0.02
    this.group.add(new HemisphereLight(SKY, GROUND, level.reflections ? SKY_POWER.reflections : SKY_POWER.plain), sun, sun.target)
  }

  /** La mappa delle ombre copre questo terreno e un po' intorno, niente di più: più è piccolo, più le ombre sono precise. */
  cover(area: Area, around = AROUND): void {
    this.land = area
    const { sun } = this, { camera } = sun.shadow, middle = new Vector3((area.minX + area.maxX) / 2, 0, (area.minZ + area.maxZ) / 2)
    const view = new Matrix4().lookAt(SUN_FROM, new Vector3(), new Vector3(0, 1, 0)).transpose(), corner = new Vector3()
    let left = 0, right = 0, bottom = 0, top = 0, back = 0, front = 0
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? area.maxX + around : area.minX - around, i & 2 ? TALLEST : 0, i & 4 ? area.maxZ + around : area.minZ - around).sub(middle).applyMatrix4(view)
      left = Math.min(left, corner.x); right = Math.max(right, corner.x); bottom = Math.min(bottom, corner.y); top = Math.max(top, corner.y)
      back = Math.min(back, corner.z); front = Math.max(front, corner.z)
    }
    sun.target.position.copy(middle)
    sun.position.copy(middle).addScaledVector(SUN_FROM, front + 5)
    Object.assign(camera, { left, right, bottom, top, near: 1, far: front - back + 10 })
    // three.js lo vuole come parte di quanto è profonda la mappa: così resta uguale con ogni terreno
    sun.shadow.bias = -BIAS / (camera.far - camera.near)
    camera.updateProjectionMatrix()
    this.stale = true
  }

  /** Una cosa grande si è mossa lì: se le ombre ci arrivano sono da rifare. */
  moved(x: number, z: number): void {
    const { land } = this
    if (land && x > land.minX - REACHES && x < land.maxX + REACHES && z > land.minZ - REACHES && z < land.maxZ + REACHES) this.stale = true
  }

  /** Se la mappa delle ombre va rifatta in questo fotogramma. */
  wantsShadow(): boolean {
    const now = this.level.shadow > 0 && (this.level.always || this.stale)
    this.stale = false
    return now
  }
  dispose(): void { this.sun.dispose() }
}
