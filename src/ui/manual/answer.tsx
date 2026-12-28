import { useId } from 'react'
import { manualPage, type ManualEntry } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'

interface AnswerProps {
  readonly entry: ManualEntry
  /** «Portami lì» di una riga; `null` se da qui non c'è dove andare. */
  readonly goTo: (line: ManualEntry['lines'][number]) => (() => void) | null
}

/** Una voce (SC-158): la domanda e, riga per riga, che cosa fare, ognuna con «Portami lì». Non scorre: sta tutta nella pagina. */
export function Answer({ entry: { question, lines, picture }, goTo }: AnswerProps) {
  const id = useId()
  return (
    <article aria-labelledby={id} className="@container min-w-0 flex-1 self-start rounded-2xl border border-border bg-card px-5 py-3">
      <h2 id={id} className="pb-1 text-lg font-semibold">{question}</h2>
      <ol className="divide-y divide-border">{lines.map((line, at) => (line.where ? <Step key={at} number={at + 1} {...line} where={line.where} /> : <Line key={at} text={line.text} go={goTo(line)} />))}</ol>
      {/* dove aiuta a capire, un'immagine del gioco (SC-158) */}
      {/* eslint-disable-next-line @next/next/no-img-element -- i file di public/manual hanno già la misura giusta */}
      {picture && <img src={picture} alt="" className="mt-3 w-full rounded-xl" />}
    </article>
  )
}

function Line({ text, go }: { readonly text: string; readonly go: (() => void) | null }) {
  const { goThere } = useTexts(manualPage).buttons
  return (
    <li className="flex items-center gap-5 py-3">
      <p className="min-w-0 flex-1 text-pretty">{text}</p>
      {/* sono tutti uguali: chi legge ad alta voce sente anche di quale riga è */}
      {go && <Button tone="quiet" label={`${goThere}: ${text}`} onClick={go} className="shrink-0">{goThere}</Button>}
    </li>
  )
}

/** Una riga di «Primi passi» (SC-175): che cosa si fa, e dove si clicca. Accanto alle domande trovate, in una finestra stretta, si scrive più piccolo: dieci righe stanno lo stesso nella pagina. */
function Step({ number, text, where }: { readonly number: number; readonly text: string; readonly where: string }) {
  return (
    <li className="grid grid-cols-[1.5rem_2fr_3fr] gap-x-3 py-1.5 leading-snug @max-2xl:py-1 @max-2xl:text-sm">
      <span className="font-semibold text-primary tabular-nums">{number}</span>
      <span className="font-semibold text-balance">{text}</span>
      <span className="text-pretty text-muted-foreground">{where}</span>
    </li>
  )
}
