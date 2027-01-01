import type { Metadata } from 'next'
import { StylePage } from './style-page'

export const metadata: Metadata = { title: 'La scelta dello stile' }

/** Le due scene della sosta sullo stile (AS-11…14). Le guarda Manuel; dopo la scelta la pagina si toglie. */
export default function Page() {
  return <StylePage />
}
