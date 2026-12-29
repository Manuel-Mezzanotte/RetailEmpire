'use client'

import { useState, type ReactNode } from 'react'
import type { Asking, Choice, ShownCopy } from '@/save/client'
import { format, parts, saves as texts } from '@/text'
import { useLanguage, useTexts } from '../language'
import { BareButton } from '../parts/button'
import { FullScreenNotice } from '../parts/full-screen-notice'
import { Problem } from '../parts/problem'
import { useSite, type Site } from '../site'
import { factsOf, realMoment } from './copies'
import type { Saves } from './saves'

type Choosing = Pick<Site, 'waiting' | 'silent'> & { readonly choose: (asking: Asking, choice: Choice) => void }

/**
 * Porta la scelta ai salvataggi. Lo tiene chi mostra la domanda: appena la scelta è fatta la domanda sparisce, e la risposta arriva dopo.
 * `onChosen`: le copie sono già al loro posto.
 */
export function useChoosing({ client, look }: Pick<Saves, 'client' | 'look'>, onChosen?: (asking: Asking, choice: Choice) => void): Choosing {
  const { waiting, silent, ask } = useSite()
  function choose(asking: Asking, choice: Choice): void {
    // se intanto è cambiato qualcosa non si è fatto niente: si riguarda, e la domanda torna com'è adesso
    ask(() => client.choose(asking.copy.save, asking.there?.save ?? null, choice), (answer) => (answer === 'done' ? onChosen?.(asking, choice) : look()))
  }
  return { waiting, silent, choose }
}

interface TwoCopiesProps {
  readonly asking: Asking
  readonly choosing: Choosing
}

/**
 * Una copia di questo browser che non può partire da sola: sul sito ce n'è un'altra (PA-108), oppure il suo slot è stato eliminato (PA-121).
 * Finché il giocatore non sceglie restano tutte e due, anche chiudendo la pagina; Esc non sceglie per lui (SC-26).
 */
export function TwoCopies({ asking, choosing }: TwoCopiesProps) {
  const { slot, copy, madeAt, there, lost } = asking, { waiting, silent } = choosing, [full, setFull] = useState(false)
  const { apart: { words, buttons }, room } = useTexts(texts)
  const free = ([2, 3] as const).find((number) => !lost[number]), problem = silent && <Problem>{room.refusals.notKept}</Problem>
  const choose = (choice: Choice): void => choosing.choose(asking, choice)
  const keepIn = (number: 2 | 3): void => choose({ keepIn: { slot: number, saw: lost[number]?.save ?? null } })

  if (!there) {
    return (
      <FullScreenNotice title={words.erased({ slot })} main={{ text: buttons.putBack, onClick: () => choose('back') }} other={{ text: buttons.drop, onClick: () => choose('drop') }}>
        {problem}
        <Copy where={words.here} copy={copy} at={madeAt} />
      </FullScreenNotice>
    )
  }
  if (full) return <WhereToKeep lost={lost} waiting={waiting} silent={silent} onKeep={keepIn} onCancel={() => setFull(false)} />
  const here = copy.summary.now, away = there.summary.now
  return (
    <FullScreenNotice
      title={words.differs} other={{ text: buttons.useTheirs, onClick: () => choose('drop') }}
      // Invio non fa mai perdere niente: la conserva, o chiede dove
      main={{ text: buttons.keep, doing: waiting ? room.buttons.keeping : null, onClick: () => (free ? keepIn(free) : setFull(true)) }}
    >
      {problem}
      <div className="grid grid-cols-2 gap-3">
        <Copy where={words.there} copy={there} at={there.savedAt} ahead={away > here} />
        <Copy where={words.here} copy={copy} at={madeAt} ahead={here > away}>{free ? words.keptIn({ slot: free }) : words.lostIfNot}</Copy>
      </div>
    </FullScreenNotice>
  )
}

interface WhereToKeepProps extends Pick<Site, 'waiting' | 'silent'> {
  /** Ciò che c'è adesso nei due slot manuali. */
  readonly lost: Asking['lost']
  readonly onKeep: (slot: 2 | 3) => void
  readonly onCancel: () => void
}
/** Gli slot 2 e 3 sono pieni: scegliere vale già come conferma, e accanto si legge quale copia si perde (PA-109). */
export function WhereToKeep({ lost, waiting, silent, onKeep, onCancel }: WhereToKeepProps) {
  const { apart: { words }, room } = useTexts(texts), { cancel } = useTexts(parts).buttons
  return (
    <FullScreenNotice title={words.where} other={{ text: cancel, onClick: onCancel }}>
      <div className="flex flex-col gap-2">
        {silent && <Problem>{room.refusals.notKept}</Problem>}
        {([2, 3] as const).map((number) => {
          const gone = lost[number]
          return (
            <BareButton key={number} size="large" tone="quiet" off={waiting} onClick={() => onKeep(number)} className="w-full">
              <span className="flex flex-col">
                {room.buttons.keepIn({ slot: number })}
                {gone && <span className="text-sm font-normal text-balance text-muted-foreground">{room.words.lost(factsOf(gone))}</span>}
              </span>
            </BareButton>
          )
        })}
      </div>
    </FullScreenNotice>
  )
}

interface CopyProps {
  readonly where: string
  readonly copy: ShownCopy
  /** Quando è stata salvata, con la data vera. */
  readonly at: string
  /** Se la partita qui è arrivata più in là che nell'altra. */
  readonly ahead?: boolean
  readonly children?: ReactNode
}
/** Ciò che serve a riconoscerla: negozio, giorno, saldo, e quando è stata salvata (PA-108). */
function Copy({ where, copy: { name, summary }, at, ahead = false, children }: CopyProps) {
  const { apart, slots: { words } } = useTexts(texts), { money } = format[useLanguage()]
  return (
    <section aria-label={where} className="flex min-w-0 flex-col gap-1 rounded-xl border border-border p-3 wrap-anywhere">
      <p className="flex min-h-6 flex-wrap items-center justify-between gap-x-2 text-sm text-muted-foreground">
        {where}{ahead && <span className="rounded-full bg-accent px-2 leading-6 font-semibold text-accent-foreground">{apart.words.ahead}</span>}
      </p>
      <h3 className="text-lg font-semibold">{name ?? summary.shop}</h3>
      {name && <p>{summary.shop}</p>}
      <p>{words.moment(summary)}</p>
      <p className="font-semibold">{money(summary.balance)}</p>
      <time dateTime={at} className="text-sm text-muted-foreground">{words.date(realMoment(at))}</time>
      {children && <p className="mt-auto pt-2 text-sm">{children}</p>}
    </section>
  )
}
