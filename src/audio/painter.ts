// Il processo che prepara i suoni: gira accanto alla pagina, così nessun fotogramma lo aspetta. Finito l'ultimo la pagina lo spegne.
import { paint, type Order } from './cookbook'
import type { Samples } from './synth'

export interface Painted extends Order { readonly samples: Samples }
/** Ciò che un processo separato ha del browser. TypeScript qui conosce solo la pagina, che si parla in un altro modo. */
interface Here {
  onmessage: ((event: MessageEvent<readonly Order[]>) => void) | null
  postMessage(message: Painted, give: ArrayBuffer[]): void
}
const here = self as unknown as Here

here.onmessage = ({ data }) => {
  for (const order of data) {
    const samples = paint(order)
    here.postMessage({ ...order, samples }, [samples.buffer])
  }
}
