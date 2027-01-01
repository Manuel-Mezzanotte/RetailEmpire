'use client'

import { ShoppingBasket } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { BarPage } from '@/shared/pages/bar'
import { format, parts } from '@/text'
import {
  Button, Confirm, ConfirmPlace, FullScreenNotice, Info, LanguageSwitch, PageGuard, Problem, SmallWindowNotice, TextField, TopBar, useLanguage, useSite, useTexts,
  useWindowSize,
} from '@/ui'
import { Buttons, Choosing, Marks, PicturesAndGoods, Quantities, Tiles } from './bricks'

/** I colori e che cosa vogliono dire (AS-28). Le classi si scrivono intere: Tailwind legge il file, non lo esegue. */
const COLORS = [
  ['bg-linear-to-b from-main to-main-low', 'Il pulsante principale'], ['bg-linear-to-b from-chosen to-chosen-low', 'Scelto'], ['bg-gain', 'Soldi che entrano'], ['bg-loss', 'Escono, manca'],
  ['bg-missed', 'Vendite mancate'], ['bg-tag', 'Un’etichetta'], ['bg-linear-to-b from-fill to-fill-low', 'Quanto è pieno'], ['bg-linear-to-b from-hours to-hours-low', 'Ore di apertura'],
  ['bg-urgent', 'Urgente'], ['bg-warning-mark', 'Attenzione'], ['bg-info', 'Da sapere'], ['bg-foreground', 'Testo'], ['bg-muted-foreground', 'Testo secondario'], ['bg-faint', 'Zero'],
] as const

/** La barra in alto con i numeri di un primo giorno, con quelli di un negozio avviato, e con i più lunghi che possono capitare. */
const bar = ({ unread, worst, ...numbers }: Omit<BarPage, 'page' | 'at' | 'avatar' | 'bell'> & Pick<BarPage['bell'], 'unread' | 'worst'>): BarPage =>
  ({ page: 'bar', at: numbers.minute, avatar: 0, bell: { unread, worst, fresh: [] }, ...numbers })
const BARS = {
  first: bar({ minute: 420_000, day: 1, year: 1, paused: true, state: 'closed', balance: 150_000, level: 1, xp: 0, xpNeeded: 130, points: 0, unread: 0, worst: null }),
  usual: bar({ minute: 684_000 + 33 * 1_440_000, day: 34, year: 1, paused: false, state: 'open', balance: 3_648_000, level: 12, xp: 1_450, xpNeeded: 2_000, points: 4, unread: 3, worst: 'urgent' }),
  longest: bar({ minute: 1_439_000 + 359 * 1_440_000, day: 360, year: 12, paused: true, state: 'closing', balance: -123_456_789, level: 100, xp: 1_234_567, xpNeeded: 2_345_678, points: 48, unread: 128, worst: 'urgent' }),
}

function Section({ title, children }: { readonly title: ReactNode; readonly children: ReactNode }) {
  return (
    <section className="tile flex flex-col gap-3 p-4 pb-5">
      <h2 className="strong flex items-center text-lg">{title}</h2>
      {children}
    </section>
  )
}

export function PartsPage() {
  const language = useLanguage(), { words } = useTexts(parts), { width, height } = useWindowSize()
  const [notice, setNotice] = useState(false), [answered, setAnswered] = useState<string | null>(null), site = useSite(), [silent, setSilent] = useState(false)
  const [email, setEmail] = useState('marta@esempio'), [password, setPassword] = useState('una password lunga')
  const [reads, setReads] = useState(0), [presses, setPresses] = useState(0)

  const press = () => setPresses((before) => before + 1)
  /** Una risposta all'avviso: per un secondo si aspetta il sito, poi l'avviso se ne va. */
  const answer = (text: string, doing: string) => ({
    text,
    doing: answered === text ? doing : null,
    onClick: () => {
      press()
      setAnswered(text)
      setTimeout(() => {
        setAnswered(null)
        setNotice(false)
      }, 1_000)
    },
  })

  return (
    <main className="scrolls h-full bg-linear-to-b from-tray to-tray-low [--color-muted-foreground:var(--color-muted-on-tray)]">
      {(['first', 'usual', 'longest'] as const).map((which) => (
        <div key={which} data-testid={`bar-${which}`} className="mb-2"><TopBar bar={BARS[which]} onBell={press} onBalance={press} onState={press} onPause={press} onSettings={press} onManual={press} /></div>
      ))}
      <div className="mx-auto flex max-w-6xl flex-col gap-9 p-6">
        <header className="flex items-center justify-between">
          <h1 className="strong text-[28px]">I pezzi dell’interfaccia</h1>
          <LanguageSwitch />
        </header>
        <Tiles /><Buttons /><Quantities /><Choosing /><PicturesAndGoods /><Marks />
        <div className="grid grid-cols-3 items-start gap-4">
          <div className="flex flex-col gap-4">
            <Section title="Pulsanti">
              <div className="flex flex-wrap items-center gap-3">
                <Button icon={ShoppingBasket} onClick={press}>Ordina merce</Button>
                <Button tone="quiet" onClick={press}>Sposta</Button>
                <Button tone="main" onClick={press}>Crea partita</Button>
              </div>
              <Button why="Ti mancano 120 €" onClick={press}>Compra per 480 €</Button>
              {site.silent && <Problem>{words.noAnswer}</Problem>}
              <Button
                doing={site.waiting ? 'Entro…' : null}
                onClick={() => {
                  press()
                  // il sito finto risponde dopo due secondi, o mai
                  site.ask(() => new Promise<void>((done) => { if (!silent) setTimeout(done, 2_000) }), () => {})
                }}
              >
                Accedi
              </Button>
              <label className="flex items-center gap-2"><input type="checkbox" checked={silent} onChange={(event) => setSilent(event.target.checked)} />Il sito non risponde</label>
              <p className="text-muted-foreground" data-testid="presses">Premuti {presses}</p>
            </Section>
            <Section title={<>Spiegazione <Info about="Attrattiva" onManual={() => setReads(reads + 1)}>Quanta gente ha voglia di entrare. Sale con l’assortimento e con un negozio in ordine.</Info></>}>
              <p className="text-muted-foreground" data-testid="manual">Il manuale si è aperto {reads} volte.</p>
            </Section>
          </div>
          <div className="flex flex-col gap-4">
            <Section title="Caselle">
              <TextField label="Email" name="email" value={email} onChange={setEmail} problem={/@.+\../.test(email) ? null : 'Manca la fine: per esempio .it o .com.'} />
              <TextField label="Password" name="password" secret value={password} onChange={setPassword} />
            </Section>
            <Section title="Avvisi a tutto schermo">
              <p className="text-muted-foreground" data-testid="window">La finestra è {width} × {height}.</p>
              <div className="flex"><Button tone="quiet" onClick={() => setNotice(true)}>Mostra un avviso</Button></div>
            </Section>
            <Section title="Pagine">
              <PageGuard><MayBreak /></PageGuard>
            </Section>
          </div>
          <div className="flex flex-col gap-4">
            <SellingCard language={language} />
            <Section title="Colori">
              <ul className="grid grid-cols-2 gap-2">
                {COLORS.map(([color, means]) => <li key={color} className="flex items-center gap-2"><span className={`${color} size-6 shrink-0 rounded-md`} />{means}</li>)}
              </ul>
            </Section>
          </div>
        </div>
      </div>
      {notice && (
        <FullScreenNotice
          title="La partita è aperta in un’altra finestra."
          main={answer('Continua qui', 'Riprendo la partita…')}
          other={answer('Annulla', 'Torno al menu…')}
        >
          Ultimo salvataggio alle 11:22.
        </FullScreenNotice>
      )}
      <SmallWindowNotice />
    </main>
  )
}

/** Una pagina che a comando si rompe, come farebbe per uno sbaglio nel codice. Con «Riprova» ne nasce una nuova, che va. */
function MayBreak() {
  const [broken, setBroken] = useState(false)
  if (broken) throw new Error('questa pagina si è rotta apposta')
  return <div className="flex"><Button tone="quiet" onClick={() => setBroken(true)}>Rompi la pagina</Button></div>
}

/** Una scheda con la sua conferma: mentre si legge la cifra scende, e la vendita può diventare impossibile (SC-05, SC-07). */
function SellingCard({ language }: { readonly language: 'it' | 'en' }) {
  const [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [value, setValue] = useState(30_000), [sold, setSold] = useState<number | null>(null)
  const [note, setNote] = useState('')
  useEffect(() => {
    const timer = setInterval(() => setValue((now) => Math.max(0, now - 100)), 1_000)
    return () => clearInterval(timer)
  }, [])
  const money = format[language].money
  return (
    <Section title="Conferma">
      <ConfirmPlace
        confirm={asking && (
          <Confirm
            title="Vendere Scaffale 2?"
            action={{
              text: `Vendi per ${money(value)}`,
              why: busy ? 'C’è un cliente davanti' : null,
              onClick: () => {
                setSold(value)
                setAsking(false)
              },
            }}
            onCancel={() => setAsking(false)}
          >
            <dl className="grid grid-cols-[1fr_auto] gap-y-1">
              <dt className="text-muted-foreground">Pagato</dt><dd>{money(60_000)}</dd>
              <dt className="text-muted-foreground">Vale adesso</dt><dd data-testid="value">{money(value)}</dd>
            </dl>
          </Confirm>
        )}
      >
        <div className="flex flex-col gap-2">
          <TextField label="Una nota" value={note} onChange={setNote} />
          <div className="flex justify-end"><Button tone="danger" onClick={() => setAsking(true)}>Vendi</Button></div>
        </div>
      </ConfirmPlace>
      <label className="flex items-center gap-2"><input type="checkbox" checked={busy} onChange={(event) => setBusy(event.target.checked)} />Intanto arriva un cliente</label>
      {sold !== null && <p className="text-sm" data-testid="sold">Venduto per {money(sold)}</p>}
    </Section>
  )
}
