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
        {furniture ? <ThingName of={furniture} className="whitespace-normal" /> : product && <ProductName product={product} className="whitespace-normal" />}{sign}
      </span>
      {after.slice(sign.length)}
    </>
  )
}
