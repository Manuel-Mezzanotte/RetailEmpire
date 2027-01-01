// Lo stato completo: quando si apre una partita, dopo un salto, e quando la vista lo chiede (docs/tecnica/formati.md, 5).
import type { CatalogId, Cents, Slot, Time, Tint } from './basics'
import type { DockCrate, FurnitureLook, GroundLook, Holding, PersonLook, StructureLook, VehicleLook } from './frame'

export interface Snapshot {
  readonly step: number; readonly now: Time; readonly pace: number; readonly paused: boolean
  readonly shop: {
    readonly name: string; readonly symbol: number; readonly main: Tint; readonly second: Tint
    readonly sign: CatalogId; readonly state: 'open' | 'closing' | 'closed'
  }
  readonly balance: Cents
  readonly structure: StructureLook
  readonly furniture: readonly {
    readonly slot: Slot; readonly now: FurnitureLook
    readonly icon: 'unserved' | 'empty' | 'build' | null; readonly shelf?: number
  }[]
  readonly prices: Readonly<Record<CatalogId, Cents>>
  readonly dock: readonly (DockCrate | null)[]                 // sei posti; sette solo con l'ultimo collo di buste (ME-113)
  readonly cargo: readonly DockCrate[]   // i colli a bordo del camion, come in `Change`; nessuno se è via o ha già scaricato tutto
  readonly people: readonly {
    readonly who: Slot; readonly person: PersonLook; readonly holds: Holding | null
    readonly face: 'happy' | 'calm' | 'upset'; readonly hurry: boolean
  }[]
  readonly vehicles: readonly { readonly who: Slot; readonly vehicle: VehicleLook }[]   // automobili, moto e biciclette; il camion no
  readonly ground: readonly GroundLook[]   // le spese a terra, dalla più vecchia
  readonly segments: ArrayBuffer    // il tratto in corso di ogni persona, di ogni veicolo e, se c'è, del camion, con i suoi tempi
  readonly count: number            // quanti tratti: valgono i primi `count`, come in Frame
  readonly path: Uint16Array        // la strada del proprietario (AS-88), come in `Change`; vuota se è fermo
}
