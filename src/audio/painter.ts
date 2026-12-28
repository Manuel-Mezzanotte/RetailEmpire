// Il processo che prepara i suoni: gira accanto alla pagina, così nessun fotogramma lo aspetta. Finito l'ultimo si spegne da solo. I programmi dei suoni
// stanno solo qui dentro: la pagina non li scarica.
import { orders, paint, rateOf, type Order } from './cookbook'
import type { Samples } from './synth'

/** Che cosa gli si chiede: anche le tre proposte per l'incasso, o no. */
export interface Wanted { readonly proposals: boolean }
export interface Painted extends Order { readonly samples: Samples; readonly rate: number }
/** Ciò che un processo separato ha del browser. TypeScript qui conosce solo la pagina, che si parla in un altro modo. */
interface Here {
  onmessage: ((event: MessageEvent<Wanted>) => void) | null
  postMessage(message: Painted, give: ArrayBuffer[]): void
  close(): void
}
const here = self as unknown as Here

here.onmessage = ({ data }) => {
  for (const order of orders(data.proposals)) {
    const samples = paint(order)
    here.postMessage({ ...order, samples, rate: rateOf(order.dish) }, [samples.buffer])
  }
  here.close()
}
