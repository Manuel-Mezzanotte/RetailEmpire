// Che cosa c'è scritto sugli arredi (docs/tecnica/negozio-3d.md, 4.3): il numero sul cartello di una cassa (CO-123). Dove si scrive lo dice
// il modello, con i suoi riquadri; il colore è quello che si legge meglio su ciò che c'è sotto (AS-21).
import type { WebGLRenderer } from 'three'
import type { Writing } from './digits'
import { Digits } from './digits'
import type { Company, Furniture, StandingFurniture } from './furniture'
import { colorOf } from './furniture'
import { toGround } from './grid'
import { inkOn } from './labels'
import type { Wardrobe } from './materials'
import type { Model, Panel } from './model'

/** Il numero di un arredo, su ogni riquadro in cui il modello lo vuole. */
export function numbersOn({ look, at, model }: StandingFurniture, company: Company): Writing[] {
  return model.panels.filter(({ show }) => show === 'number').map((panel) => {
    const { x, z } = toGround(at, panel.x, panel.z), { y, width, height, turn } = panel
    return { x, y, z, width, height, turn: at.turn + turn, text: String(look.number), ink: inkOn(colorOf(model.zones[zoneBehind(model, panel)], company, look)) }
  })
}

/** Quanto può stare lontano un riquadro dalla faccia che ha dietro, in metri: poco più dei 5 millimetri di `modelli.md`, 3.2. */
const BEHIND = 0.006
/** La zona di colore della faccia che un riquadro ha dietro: quella del vertice più vicino, fra quelli che stanno lì e guardano dalla stessa parte. */
function zoneBehind({ near: { opaque } }: Model, { x, y, z, turn }: Panel): number {
  const outX = Math.sin(turn), outZ = Math.cos(turn)
  let zone = 0, closest = Infinity
  if (opaque) for (let i = 0; i < opaque.at.length / 3; i++) {
    const dx = x - opaque.at[i * 3], dy = y - opaque.at[i * 3 + 1], dz = z - opaque.at[i * 3 + 2], gap = dx * outX + dz * outZ, away = Math.hypot(dx, dy, dz)
    if (gap < 0 || gap > BEHIND || away >= closest || opaque.normals[i * 4] * outX + opaque.normals[i * 4 + 2] * outZ < 120) continue
    closest = away
    zone = opaque.data[i * 4]
  }
  return zone
}

export class Tags {
  private readonly digits: Digits
  private stale = true
  constructor(gl: WebGLRenderer, wardrobe: Wardrobe, private readonly furniture: Furniture, private readonly company: () => Company) { this.digits = new Digits(gl, wardrobe) }
  get mesh(): Digits['mesh'] { return this.digits.mesh }

  /** È cambiato un arredo, un colore o il piano: si riscrive tutto, una volta sola prima del prossimo fotogramma. */
  again(): void { this.stale = true }
  update(floor: number): void {
    if (!this.stale) return
    this.stale = false
    this.digits.show([...this.furniture.all.values()].filter(({ look }) => look.state === 'ready' && look.place.floor === floor).flatMap((one) => numbersOn(one, this.company())))
  }
  dispose(): void { this.digits.dispose() }
}
