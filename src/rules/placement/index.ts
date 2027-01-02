// Posare, cambiare un muro, dipingere: l'unica porta delle regole che anche il negozio 3D può usare (docs/tecnica/regole.md, 7).
export { checkGrow, checkShrink, checkUse, growWork, shrinkWork, withUse, type GrowWork, type PortionInHand, type ShrinkWork } from './building'
export { applyToPlan, planFrom, type PlanCopy } from './copy'
export { checkLot, lotOpen, lotPrice, lotsLeft } from './lots'
export { checkPlacement, spaceFor, type InHand, type KeptCell } from './furniture'
export { UNPAINTED, cellFacing, checkPaint, firstOf, paintWith, partKey, partsOf, roomIn, tintAt, type Painted, type Part } from './painting'
export { checkRemoval, checkWall, removalWork, wallWork, type WallInHand, type WallWork } from './wall'
export type { Plan } from '../plan/plan'
