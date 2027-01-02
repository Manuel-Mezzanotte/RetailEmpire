// Un modello come lo usa il disegno (docs/tecnica/modelli.md, 3): solo numeri, niente three.js e niente pagina. Così si prova in Node,
// e le scatole di `src/stand-in/world` ne danno uno uguale senza passare da Blender.
import type { FreshLay, Zone } from '../shared/models'
import type { PackSheets } from '../shared/symbols/pack-sheets'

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
  /** Di quanti radianti pende verso chi compra, con il davanti più in basso: profondità e aria si misurano lungo la pendenza (modelli.md, 3.2). */
  readonly lean?: number
  /** È una fila di ganci: la merce ci pende, e l'aria sta sotto. */
  readonly hang?: boolean
}
/** Una parte che si muove: gira intorno a un perno verticale, scorre o sale. `amount`: gradi o metri, tutta aperta. */
export interface Door {
  readonly kind: 'turn' | 'slide' | 'rise'
  readonly amount: number
  readonly x: number; readonly y: number; readonly z: number
  /** I ripiani che chiude. */
  readonly boards: readonly number[]
}
/** Un riquadro su cui il gioco scrive: il centro, un filo davanti alla sua faccia, le misure, e di quanti radianti è girato rispetto al fronte. */
export interface Panel {
  readonly x: number; readonly y: number; readonly z: number
  readonly width: number; readonly height: number; readonly turn: number
  /** Che cosa ci va (docs/tecnica/modelli.md, 3.2). */
  readonly show: string | undefined
}
/** Un posto a terra davanti all'arredo, e i ripiani che si raggiungono da lì. */
export interface Stand { readonly x: number; readonly z: number; readonly boards: readonly number[] }
/** Da dove parte un cestino o un carrello da prendere: il mezzo della sua base, e di quanti radianti è girato rispetto al fronte. */
export interface Lend { readonly x: number; readonly y: number; readonly z: number; readonly turn: number }

export interface Model {
  readonly zones: readonly Zone[]
  readonly near: Form
  readonly far: Form
  /** Ripiano per ripiano, dall'asse più alta. */
  readonly boards: readonly Board[]
  /** Dove sta il cartellino di ogni ripiano. */
  readonly prices: readonly { readonly shelf: number; readonly x: number; readonly y: number; readonly z: number; readonly back: boolean }[]
  readonly panels: readonly Panel[]
  readonly doors: readonly Door[]
  readonly takes: readonly Stand[]
  /** Solo un portacestini o una fila di carrelli: dove sta ognuno di quelli che si possono prendere. */
  readonly lends?: readonly Lend[]
  /** Solo le confezioni: un pezzo può stare sopra un altro. */
  readonly stacks: boolean
  /** Solo i freschi: come stanno sul ripiano, a mucchio, a tegole o a strati. */
  readonly lay?: FreshLay
}

export const EMPTY: Form = { opaque: null, glass: null }
/** Come finisce il nome di un collo aperto, che per il resto si chiama come quello chiuso. */
export const OPEN = '--open'

/** Un file con più pezzi, come `building.glb`: le zone sono uguali per tutti. */
export interface Pack {
  readonly zones: readonly Zone[]
  /** Chi ha una forma sola, come una lettera dell'insegna, da vicino e da lontano ha la stessa. */
  readonly pieces: ReadonlyMap<string, { readonly near: Form; readonly far: Form }>
  /** Ciò che un pezzo, o un punto, dice di sé: dove sta, e per esempio quanto è larga una lettera con il suo spazio. */
  readonly notes: ReadonlyMap<string, Readonly<Record<string, unknown>>>
}

/** Un pezzo che una persona ha addosso: una forma che segue le ossa. */
export interface Wear extends Shape {
  /** A ogni vertice: le due ossa che segue, quanto conta la prima (255: solo lei), e quanto il piede si porta dietro quel punto. */
  readonly bones: Uint8Array
  /** Di quanto si sposta in una persona molto robusta: 127 vuol dire 10 centimetri. Il quarto numero: quanto segue il petto che si gira, o con il segno meno la testa. */
  readonly stout: Int8Array
}
export interface Clip { readonly first: number; readonly last: number; readonly seconds: number }
/** Le persone (modelli.md, 8): i pezzi e i movimenti, già calcolati posa per posa. */
export interface PeopleModel {
  readonly zones: readonly Zone[]
  readonly pieces: ReadonlyMap<string, { readonly near: Wear; readonly far: Wear }>
  readonly bones: readonly string[]
  /** Tutte le pose, una dopo l'altra: per ogni osso le tre righe di una matrice, dodici numeri. */
  readonly poses: Float32Array
  readonly clips: Readonly<Record<string, Clip>>
  /** Il centro del palmo sinistro e del destro nella forma di partenza, e della base di ciò che si porta con due mani. */
  readonly palms: readonly [left: Point, right: Point]
  readonly prop: Point
  /** Il centro della suola sinistra e della destra, nella forma di partenza: quello che resta fermo quando il piede è a terra. */
  readonly soles: readonly [left: Point, right: Point]
}
export type Point = readonly [x: number, y: number, z: number]

/** Da dove vengono i modelli: dal sito, oppure le scatole. `null`: quel modello non c'è. */
export interface ModelSource {
  load(key: string): Promise<Model | null>
  pack(key: string): Promise<Pack | null>
  people(): Promise<PeopleModel | null>
  /** Ciò che è stampato sulle confezioni. */
  sheets(): Promise<PackSheets | null>
}
