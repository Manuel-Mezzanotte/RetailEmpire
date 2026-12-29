import { LocateFixed } from 'lucide-react'
import { useId } from 'react'
import { manualPage, type ManualEntry } from '@/text'
import { useTexts } from '../language'
import { Back } from '../parts/back'
import { Button } from '../parts/button'
import { Picture } from '../parts/picture'
import { StepNumber, Tile } from '../parts/tile'
import { PictureOf } from './pictures'

interface AnswerProps {
  readonly entry: ManualEntry
  /** «Portami lì» di una riga; `null` se da qui non c'è dove andare. */
  readonly goTo: (line: ManualEntry['lines'][number]) => (() => void) | null
}

/** Una voce (SC-158): la domanda e, sotto, che cosa fare: una tessera per riga, con la sua immagine e «Portami lì». Non scorre: sta tutta nella pagina. */
export function Answer({ entry: { id: entry, question, lines }, goTo }: AnswerProps) {
  const id = useId(), isLong = lines.some(({ where }) => where !== undefined)
  return (
    <article aria-labelledby={id} className="flex min-h-0 flex-1 flex-col gap-3.5 low:gap-2.5">
      {/* a destra c'è la ricerca, che resta ferma mentre la voce cambia */}
      <header className="flex min-h-11.5 shrink-0 items-center gap-3 pr-74 low:min-h-10 narrow:pr-52">
        <Back /><h2 id={id} className="strong text-[28px] leading-[1.1] tracking-[-0.01em] narrow:text-[22px]">{question}</h2>
      </header>
      <ol className={`grid min-h-0 flex-1 grid-cols-2 gap-3.5 low:gap-2.5 ${isLong ? 'grid-rows-5 low:grid-rows-[repeat(5,auto)] low:gap-1.75 narrow:grid-rows-[repeat(5,auto)] narrow:gap-2' : 'grid-rows-2'}`}>
        {lines.map((line, at) => <li key={at} className="grid min-h-0">{line.where === undefined ? <Step entry={entry} at={at} text={line.text} go={goTo(line)} /> : <FirstStep entry={entry} at={at} text={line.text} where={line.where} />}</li>)}
      </ol>
    </article>
  )
}

interface StepProps { readonly entry: string; readonly at: number; readonly text: string }

function Step({ entry, at, text, go }: StepProps & { readonly go: (() => void) | null }) {
  const { goThere } = useTexts(manualPage).buttons
  return (
    <Tile className="grid min-h-0 grid-cols-[200px_minmax(0,1fr)] gap-4.5 p-2.5 text-lg leading-[1.35] narrow:grid-cols-[116px_minmax(0,1fr)] narrow:gap-3.5 narrow:text-[17px] narrow:leading-[1.25] low:grid-cols-[96px_minmax(0,1fr)] low:gap-2.75 low:p-1.75 low:text-base low:leading-[1.22]">
      <Picture className="h-full"><PictureOf entry={entry} line={at} /><StepNumber>{at + 1}</StepNumber></Picture>
      <div className="flex min-h-0 flex-col items-start justify-between gap-1 py-1.5 pr-2 low:py-0.5 low:pr-1">
        <p className="text-pretty">{text}</p>
        {/* sono tutti uguali: chi legge ad alta voce sente anche di quale riga è */}
        {go && <Button size="small" icon={LocateFixed} label={`${goThere}: ${text}`} onClick={go}>{goThere}</Button>}
      </div>
    </Tile>
  )
}

/** Una riga di «Primi passi» (SC-175): che cosa si fa, e dove si clicca. Dieci stanno nella pagina, su due colonne. */
function FirstStep({ entry, at, text, where }: StepProps & { readonly where: string }) {
  return (
    <Tile className="grid min-h-0 grid-cols-[104px_minmax(0,1fr)] items-center gap-4 p-2 leading-[1.25] narrow:grid-cols-[76px_minmax(0,1fr)] narrow:gap-3 narrow:p-1.5 narrow:leading-[1.16] low:grid-cols-[66px_minmax(0,1fr)] low:gap-2.5 low:p-1.25 low:leading-[1.14]">
      <Picture className="h-full">
        <PictureOf entry={entry} line={at} small />
        {/* il riquadro è piccolo: il numero di una voce coprirebbe l'immagine */}
        <span className="absolute top-1.25 left-1.25 z-1 grid size-6.5 place-items-center rounded-lg bg-foreground font-semibold text-white low:top-0.5 low:left-0.5 low:size-5.5 low:rounded-[7px]">{at + 1}</span>
      </Picture>
      <p className="pr-1"><b className="strong block text-lg leading-[1.2] narrow:text-[17px] low:text-base low:leading-[1.14]">{text}</b><span className="text-pretty text-muted-foreground">{where}</span></p>
    </Tile>
  )
}
