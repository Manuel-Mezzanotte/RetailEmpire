import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Icon } from './icon'

/** Un messaggio che non riguarda una voce sola: sta sopra il pulsante (SC-211). Chi legge ad alta voce lo dice appena compare. */
export function Problem({ children }: { readonly children: ReactNode }) {
  return <p role="alert" className="flex items-start gap-2 font-semibold text-urgent"><span className="mt-0.5"><Icon of={TriangleAlert} size={19} /></span>{children}</p>
}
