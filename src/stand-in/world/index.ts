// La mappa piatta e le scatole al posto dei modelli (docs/TECNICA.md, 11).
import type { Studio, World, WorldEvent } from '../../shared/world'
import type { Catalog } from '../../world'
import { catalog as real, createStage } from '../../world'
import { FlatMap } from './flat-map'
import { createFlatStudio } from './flat-studio'

/** Come `createWorld` del mondo vero: chi la usa cambia solo l'import. Le prove le danno un catalogo piccolo. */
export function createWorld(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void, catalog: Catalog = real): World {
  return createStage(canvas, tell, new FlatMap(canvas, catalog), catalog)
}

export function createStudio(catalog: Catalog = real): Studio {
  return createFlatStudio(catalog)
}
