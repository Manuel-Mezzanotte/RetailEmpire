// La mappa piatta e le scatole al posto dei modelli (docs/TECNICA.md, 11).
import type { World, WorldEvent } from '../../shared/world'
import { createStage } from '../../world'
import { FlatMap } from './flat-map'

/** Come `createWorld` del mondo vero: chi la usa cambia solo l'import. */
export function createWorld(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void): World {
  return createStage(canvas, tell, new FlatMap(canvas))
}
export { createStudio } from './flat-studio'
