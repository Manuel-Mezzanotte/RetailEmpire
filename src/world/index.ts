// La porta del negozio 3D (docs/tecnica/formati.md, 11). Le altre cartelle usano solo `createWorld` e `createStudio`; il resto serve alla mappa
// piatta, alle scatole e alle regole finte, che stanno in `src/stand-in` e leggono la partita nello stesso modo, e `Gauge` alla scena di carico.
import type { World, WorldEvent } from '../shared/world'
import { Drawing } from './drawing'
import type { ModelSource } from './model'
import { siteModels } from './models'
import { createStage } from './stage'

/** Il negozio in 3D. `models`: da dove vengono i modelli, se non sono quelli del gioco (docs/tecnica/formati.md, 11). */
export function createWorld(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void, { models = siteModels() }: { readonly models?: ModelSource } = {}): World {
  return createStage(canvas, tell, new Drawing(canvas, tell, models))
}

export { Camera } from './camera'
export { Gauge, type Block } from './gauge'
export { cellAt, cellsOf, edgeLine, edgeNear, fromGround, landsOf, onGrid, standing } from './grid'
export { createAddressBook } from './miniatures'
export { paintWith } from './painting'
export type { Form, Model, ModelSource, Shape } from './model'
export { siteModels } from './models'
export type { Box } from './shaper'
export { shapeOf } from './shaper'
export { slotPicture } from './slot-picture'
export type { Painter, Scene } from './stage'
export { circleAt, createStage } from './stage'
export { createStudio } from './studio'
export { UNPAINTED, pieceAt } from './things'
