'use client'

import { ShoppingBasket } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { format } from '@/text'
import {
  Button, Confirm, ConfirmPlace, FullScreenNotice, Info, LanguageSwitch, SmallWindowNotice, TextField, useLanguage, useWindowSize,
} from '@/ui'

/** I colori e che cosa vogliono dire. Le classi si scrivono intere: Tailwind legge il file, non lo esegue. */
const COLORS = [
  ['bg-primary', 'Pulsanti, va bene'], ['bg-final', 'Chiude il lavoro'], ['bg-urgent', 'Urgente, manca'], ['bg-warning', 'Attenzione'],
  ['bg-info', 'Informazione'], ['bg-points', 'Punti sviluppo'], ['bg-foreground', 'Testo'], ['bg-muted-foreground', 'Testo secondario'],
] as const

function Section({ title, children }: { readonly title: ReactNode; readonly children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
      <h2 className="flex items-center text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export function PartsPage() {
  const language = useLanguage(), { width, height } = useWindowSize()
  const [notice, setNotice] = useState(false), [answered, setAnswered] = useState<string | null>(null), [signing, setSigning] = useState(false)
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
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 p-6">
        <header className="flex items-center justify-between">
          <h1 className="font-condensed text-3xl font-semibold">I pezzi dell’interfaccia</h1>
          <LanguageSwitch />
        </header>
        <div className="grid grid-cols-3 items-start gap-4">
          <div className="flex flex-col gap-4">
            <Section title="Pulsanti">
              <div className="flex flex-wrap items-center gap-3">
                <Button icon={ShoppingBasket} onClick={press}>Ordina merce</Button>
                <Button tone="quiet" onClick={press}>Sposta</Button>
                <Button tone="final" onClick={press}>Crea partita</Button>
              </div>
              <Button why="Ti mancano 120 €" onClick={press}>Compra per 480 €</Button>
              <Button
                doing={signing ? 'Entro…' : null}
                onClick={() => {
                  press()
                  setSigning(true)
                  setTimeout(() => setSigning(false), 2_000)
                }}
              >
                Accedi
              </Button>
              <p className="text-sm text-muted-foreground" data-testid="presses">Premuti {presses}</p>
            </Section>
            <Section title={<>Spiegazione <Info about="Attrattiva" onManual={() => setReads(reads + 1)}>Quanta gente ha voglia di entrare. Sale con l’assortimento e con un negozio in ordine.</Info></>}>
              <p className="text-sm text-muted-foreground" data-testid="manual">Il manuale si è aperto {reads} volte.</p>
            </Section>
          </div>
          <div className="flex flex-col gap-4">
            <Section title="Caselle">
              <TextField label="Email" name="email" value={email} onChange={setEmail} problem={/@.+\../.test(email) ? null : 'Manca la fine: per esempio .it o .com.'} />
              <TextField label="Password" name="password" secret value={password} onChange={setPassword} />
            </Section>
            <Section title="Avvisi a tutto schermo">
              <p className="text-sm text-muted-foreground" data-testid="window">La finestra è {width} × {height}.</p>
              <div className="flex"><Button tone="quiet" onClick={() => setNotice(true)}>Mostra un avviso</Button></div>
            </Section>
          </div>
          <div className="flex flex-col gap-4">
            <SellingCard language={language} />
            <Section title="Colori">
              <ul className="grid grid-cols-2 gap-2 text-sm">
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
          <div className="flex justify-end"><Button tone="quiet" onClick={() => setAsking(true)}>Vendi</Button></div>
        </div>
      </ConfirmPlace>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={busy} onChange={(event) => setBusy(event.target.checked)} />Intanto arriva un cliente</label>
      {sold !== null && <p className="text-sm" data-testid="sold">Venduto per {money(sold)}</p>}
    </Section>
  )
}
