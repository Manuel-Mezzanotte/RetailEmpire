// La porta del negozio 3D (docs/tecnica/formati.md, 11). Le altre cartelle usano solo `createWorld` e `createStudio`; il resto serve
// alla mappa piatta e alle scatole, che stanno in `src/stand-in/world` e leggono la partita nello stesso modo.
export { Camera } from './camera'
export { cellsOf, edgeLine, edgeNear, fromGround, landsOf, standing } from './grid'
export { createAddressBook } from './miniatures'
export { roomAt } from './placing'
export type { Painter, Scene } from './stage'
export { MARK, createStage } from './stage'
export { UNPAINTED, callName, pieceAt } from './things'
