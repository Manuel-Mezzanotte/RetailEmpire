'use client'

import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { CatalogId } from '@/shared/basics'
import { useLanguage } from '../language'
import { report } from '../report'
import { useShop } from './shop'

/**
 * L'immagine di un arredo, nei colori del negozio. Si chiede allo studio ogni volta che si mostra, e non si mette da parte: a tenerla ci pensa
 * lui (docs/tecnica/negozio-3d.md, 4.6). Il nome sta sempre scritto accanto, quindi chi legge ad alta voce qui non sente niente.
 */
export function Miniature({ model, large, className }: { readonly model: CatalogId; readonly large?: true; readonly className?: string }) {
  const { studio, company: { main, second } } = useShop(), language = useLanguage(), [picture, setPicture] = useState<string | null>(null)
  useEffect(() => {
    let here = true
    studio.draw({ model }, { language, main, second, large }).then((address) => { if (here) setPicture(address) }).catch(report)
    return () => { here = false }
  }, [studio, model, large, language, main, second])
  return <div aria-hidden style={picture ? { backgroundImage: `url("${picture}")` } : undefined} className={cn('rounded-xl bg-muted bg-contain bg-center bg-no-repeat', className)} />
}
