// La mappa piatta, le scatole al posto dei modelli e un negozio fermo da guardare (docs/TECNICA.md, 11).
import type { World, WorldEvent } from '../../shared/world'
import { createStage } from '../../world'
import { FlatMap } from './flat-map'

/** Come `createWorld` del mondo vero: chi la usa cambia solo l'import. */
export function createWorld(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void): World {
  return createStage(canvas, tell, new FlatMap(canvas))
}
export { Crowd, type Size } from './crowd'
export { createStudio } from './flat-studio'
export { type Posed, PosedShop } from './posed-shop'
export { type AnyShop, type Order, RealShop, stillShop } from './real-shop'
export { type RunningShop, runShop } from './running-shop'
