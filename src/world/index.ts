// La porta del negozio 3D (docs/tecnica/formati.md, 11). Le altre cartelle usano solo `createWorld` e `createStudio`; il resto serve
// alla mappa piatta e alle scatole, che stanno in `src/stand-in/world` e leggono la partita nello stesso modo.
export type { Catalog } from './catalog'
export { catalog, extentOf } from './catalog'
export { Camera } from './camera'
export type { Standing } from './grid'
export { LOTS, cellsOf, edgeKey, edgeLine, edgeNear, fromGround, inside, standing, toGround } from './grid'
export type { Ghost } from './hand'
export { createAddressBook } from './miniatures'
export type { Playback } from './playback'
export { roomAt } from './placing'
export type { Look, Painter, Scene, Settings } from './stage'
export { MARK, createStage } from './stage'
export { UNPAINTED, callName, pieceAt } from './things'
