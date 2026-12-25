// La porta del negozio 3D (docs/tecnica/formati.md, 11). Le altre cartelle usano solo `createWorld` e `createStudio`; il resto serve
// alla mappa piatta e alle scatole, che stanno in `src/stand-in/world` e leggono la partita nello stesso modo.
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
export { cellsOf, edgeLine, edgeNear, fromGround, landsOf, standing } from './grid'
export { createAddressBook } from './miniatures'
export type { Form, Model, ModelSource, Shape } from './model'
export { siteModels } from './models'
export { roomAt } from './placing'
export type { Box } from './shaper'
export { shapeOf } from './shaper'
export type { Painter, Scene } from './stage'
export { MARK, createStage } from './stage'
export { UNPAINTED, pieceAt } from './things'
// la sosta sullo stile: si toglie dopo la scelta
export type { StyleColors, StyleSide, StyleStop } from './style-stop'
export { createStyleStop, styleSide } from './style-stop'
