// Il processo che prepara i suoni: gira accanto alla pagina, così nessun fotogramma lo aspetta. Finito l'ultimo si spegne da solo. I programmi dei suoni
// stanno solo qui dentro: la pagina non li scarica.
import { orders, paint, type Order } from './cookbook'
import { RATE, type Samples } from './synth'

export interface Painted extends Order { readonly samples: Samples; readonly rate: number }
/** Ciò che un processo separato ha del browser. TypeScript qui conosce solo la pagina, che si parla in un altro modo. */
interface Here {
  onmessage: (() => void) | null
  postMessage(message: Painted, give: ArrayBuffer[]): void
  close(): void
}
const here = self as unknown as Here

here.onmessage = () => {
  for (const order of orders()) {
    const samples = paint(order)
    here.postMessage({ ...order, samples, rate: RATE }, [samples.buffer])
  }
  here.close()
}
