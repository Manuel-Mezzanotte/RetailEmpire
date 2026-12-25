// Un modello come lo usa il disegno (docs/tecnica/modelli.md, 3): solo numeri, niente three.js e niente pagina. Così si prova in Node,
// e le scatole di `src/stand-in/world` ne danno uno uguale senza passare da Blender.
import type { Zone } from '../shared/models'

/** Una forma. Ogni vertice porta posto, normale e i quattro numeri di modelli.md, 3.4. */
export interface Shape {
  readonly at: Float32Array
  /** x, y, z e uno 0: 127 vuol dire 1. */
  readonly normals: Int8Array
  /** Zona di colore, parte mobile, ombra cotta (255: in piena luce), riserva. */
  readonly data: Uint8Array
  /** Dove cade ogni vertice sull'etichetta; `null` se la forma non ne ha. */
  readonly label: Float32Array | null
  readonly index: Uint16Array
}
/** Il vetro sta a parte: si disegna dopo tutto il resto. */
export interface Form { readonly opaque: Shape | null; readonly glass: Shape | null }

/** Un'asse su cui sta la merce: il centro, le misure e l'aria che ha sopra. `back`: guarda il lato opposto al fronte. */
export interface Board {
  readonly shelf: number
  readonly x: number; readonly y: number; readonly z: number
  readonly width: number; readonly depth: number; readonly clear: number
  readonly back: boolean
}
/** Una parte che si muove: gira intorno a un perno verticale, scorre o sale. `amount`: gradi o metri, tutta aperta. */
export interface Door {
  readonly kind: 'turn' | 'slide' | 'rise'
  readonly amount: number
  readonly x: number; readonly y: number; readonly z: number
  /** I ripiani che chiude. */
  readonly boards: readonly number[]
}
/** Un posto a terra davanti all'arredo, e i ripiani che si raggiungono da lì. */
export interface Stand { readonly x: number; readonly z: number; readonly boards: readonly number[] }

export interface Model {
  readonly zones: readonly Zone[]
  readonly near: Form
  readonly far: Form
  /** Ripiano per ripiano, dall'asse più alta. */
  readonly boards: readonly Board[]
  /** Dove sta il cartellino di ogni ripiano. */
  readonly prices: readonly { readonly shelf: number; readonly x: number; readonly y: number; readonly z: number; readonly back: boolean }[]
  readonly doors: readonly Door[]
  readonly takes: readonly Stand[]
}

export const EMPTY: Form = { opaque: null, glass: null }

/** Da dove vengono i modelli: dal sito, oppure le scatole. `null`: quel modello non c'è. */
export interface ModelSource { load(key: string): Promise<Model | null> }
