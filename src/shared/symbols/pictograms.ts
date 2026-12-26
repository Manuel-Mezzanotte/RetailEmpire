// Il pittogramma di un prodotto (AS-34; docs/tecnica/modelli.md, 7): un tracciato di un colore solo, in un quadrato di 24 × 24. Lo stesso
// sul collo, sul cartellino e nelle liste del tablet.
import type { GoodsModel } from '../catalog'
import labels from './labels.json'
import shop from './shop.json'

const DRAWN: Readonly<Record<string, string>> = labels

/** Il suo, se c'è; se no quello del suo gruppo di simili; se no quello del reparto. Chi non ne ha ancora nessuno porta il cestino. */
export function pictogramOf(goods: GoodsModel): string {
  const names = goods.department === null ? [goods.id] : [goods.id, goods.data.similar ?? goods.id, goods.department]
  const name = names.find((one) => Object.hasOwn(DRAWN, one))
  return name === undefined ? shop.basket : DRAWN[name]
}
