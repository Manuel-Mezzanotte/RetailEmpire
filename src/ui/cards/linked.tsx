'use client'

import { nameOf } from '@/catalog'
import type { CatalogId, Named } from '@/shared/basics'
import { furnitureName } from '@/text'
import { ProductName, ThingName } from '../game/names'
import { useLanguage } from '../language'

interface LinkedProps {
  readonly children: string
  /** Di chi parla la frase, se di qualcuno. */
  readonly product?: CatalogId | null
  readonly furniture?: Named
}
/** Il pulsante è grande almeno 32 (SC-171) e sporge dalla frase da ogni lato: la riga resta alta uguale, e il segno dopo resta attaccato al nome. */
const LOOK = '-mx-2 my-[calc((1lh-2rem)/2)] px-2 whitespace-normal'

/** Un nome che è già un titolo, grande e in grassetto: il filo che dice che si clicca compare passandoci sopra (STILE-E.md non lo ha). */
export const QUIET_NAME = 'decoration-transparent hover:text-inherit'

/** Una frase in cui il nome di un prodotto, o di un arredo, si clicca e apre la sua scheda (SC-13). In che punto sta lo decide la lingua. */
export function Linked({ children: sentence, product, furniture }: LinkedProps) {
  const language = useLanguage(), name = furniture ? furnitureName(furniture, language) : product ? nameOf(product)[language] : null, at = name ? sentence.indexOf(name) : -1
  if (!name || at < 0) return sentence
  const after = sentence.slice(at + name.length), sign = after.slice(0, after.search(/\s|$/))
  return (
    <>
      {sentence.slice(0, at)}
      {/* il punto, o la virgola, non va a capo da solo */}
      <span className="whitespace-nowrap">
        {furniture ? <ThingName of={furniture} className={LOOK} /> : product && <ProductName product={product} className={LOOK} />}{sign}
      </span>
      {after.slice(sign.length)}
    </>
  )
}
