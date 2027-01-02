'use client'

import { ArrowLeftRight, BellRing, ChevronDown, Hammer, LocateFixed, Move, Package, Plus, ShoppingCart, Tag, Truck, Undo2, Wallet, Warehouse, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { TINTS } from '@/shared/tints'
import {
  ActionTile, Amount, Back, Badge, BarButton, Button, ChosenMark, Corner, Cutout, Empty, EmptySpot, FillBar, IconButton, Miniature, ModuleTile, NoticeMark, Photo, Picture, PriceTag, ProductTile,
  Quantity, SearchField, Segments, Shelf, StepNumber, Stepper, Swatch, Tabs, TextField, Tile, TileButton,
} from '@/ui'

const nothing = (): void => {}

/** Un gruppo di mattoni sul vassoio, dove stanno davvero. */
export function Group({ title, children, className = '' }: { readonly title: ReactNode; readonly children: ReactNode; readonly className?: string }) {
  return (
    <section className={`flex flex-col gap-4 ${className}`}>
      <h2 className="strong flex items-center text-[21px]">{title}</h2>
      {children}
    </section>
  )
}
const Row = ({ children, className = '' }: { readonly children: ReactNode; readonly className?: string }) => <div className={`flex flex-wrap items-center gap-3 ${className}`}>{children}</div>
const Said = ({ children }: { readonly children: string }) => <p className="text-muted-foreground">{children}</p>

/** Le tessere: spessa 3 si legge, spessa 6 si preme, gialla è scelta, al 45% è spenta, tratteggiata è vuota. */
export function Tiles() {
  const [chosen, setChosen] = useState(true), [spot, setSpot] = useState(false)
  return (
    <Group title="Tessere">
      <div className="grid grid-cols-5 gap-3.5">
        <Tile className="px-4 py-3.5">Si legge</Tile>
        <TileButton onClick={nothing} className="px-4 py-3.5"><span>Si preme</span></TileButton>
        <TileButton chosen={chosen} onClick={() => setChosen(!chosen)} className="px-4 py-3.5"><span>Scelta <span className="font-normal text-muted-foreground">fino a 20</span></span></TileButton>
        <TileButton onClick={nothing} why="Non c’è niente da riportare" className="px-4 py-3.5"><span>Spenta</span></TileButton>
        <EmptySpot chosen={spot} onClick={() => setSpot(!spot)} className="py-3">Vuota</EmptySpot>
        <Tile money="gain" className="px-4 py-3.5">Entrano <Amount cents={11_780} /></Tile>
        <Tile money="loss" className="px-4 py-3.5">Escono <Amount cents={-21_750} /></Tile>
        <Tile money="missed" className="px-4 py-3.5">Mancate <Amount missed cents={5_310} /></Tile>
        <Tile className="px-4 py-3.5">Niente <Amount cents={0} /></Tile>
        <Tile className="flex items-center gap-2 px-4 py-3.5"><PriceTag>4,90 €</PriceTag><Badge>20 pezzi</Badge></Tile>
      </div>
    </Group>
  )
}

export function Buttons() {
  return (
    <Group title="Pulsanti">
      <Row>
        <Button tone="main" icon={ShoppingCart} onClick={nothing}>Guarda e paga</Button>
        <Button tone="main" size="small" onClick={nothing}>Apri ora</Button>
        <Button tone="main" onClick={nothing} why="Ti mancano 120 €">Compra per 480 €</Button>
        <Button tone="main" doing="Entro…">Accedi</Button>
      </Row>
      <Row>
        <Button onClick={nothing}>Annulla</Button>
        <Button icon={Plus} onClick={nothing}>Aggiungi prodotti</Button>
        <Button icon={Truck} onClick={nothing}>Ordini inviati <Badge className="ml-1">1</Badge></Button>
        <Button icon={Undo2} onClick={nothing} why="Sono già quelli">Volumi iniziali</Button>
        <Button tone="danger" icon={Tag} onClick={nothing}>Vendi</Button>
        <Button tone="danger" icon={Hammer} onClick={nothing}>Demolisci</Button>
        <IconButton icon={LocateFixed} label="Porta la vista qui" onClick={nothing} />
        <IconButton icon={X} label="Chiudi" onClick={nothing} />
        <Back home={{ name: 'Magazzino', go: nothing }} /><Back named home={{ name: 'Settimana', go: nothing }} />
      </Row>
      <div className="w-103"><Button tone="main" size="large" wide photo={<Photo of="owner" />} onClick={nothing}>Rifornisci</Button></div>
    </Group>
  )
}

export function Quantities() {
  const [crates, setCrates] = useState(2), [price, setPrice] = useState(130)
  const less = { label: 'Uno in meno', onClick: () => setCrates(Math.max(1, crates - 1)) }, more = { label: 'Uno in più', onClick: () => setCrates(crates + 1) }
  const step = (by: number) => ({ label: by < 0 ? 'Costa meno' : 'Costa di più', onClick: () => setPrice(price + by) }), tag = `${Math.floor(price / 100)},${String(price % 100).padStart(2, '0')} €`
  return (
    <Group title="«−, numero, +»">
      <div className="grid grid-cols-4 items-center gap-6">
        {(['huge', 'large', 'normal', 'small'] as const).map((size) => <Quantity key={size} size={size} value={crates} unit={size === 'small' ? undefined : `${crates * 24} pezzi`} less={less} more={more} />)}
        <Quantity size="large" value={1} unit="24 pezzi" less={less} more={more} />
        <Stepper size="normal" className="gap-1.75" less={step(-10)} more={step(10)}><PriceTag className="px-0 py-2 text-[21px] leading-tight">{tag}</PriceTag></Stepper>
        <Stepper size="small" less={{ ...step(-10), why: 'Più di così no' }} more={step(10)}><b className="strong text-xl">08:00</b></Stepper>
      </div>
    </Group>
  )
}

export function Choosing() {
  const [page, setPage] = useState<'order' | 'stockroom' | 'prices'>('order'), [category, setCategory] = useState<string>('all'), [group, setGroup] = useState('pantry'), [voice, setVoice] = useState('goods'), [which, setWhich] = useState('fix'), [text, setText] = useState('')
  return (
    <Group title="Tasti fra cui se ne sceglie uno">
      <Row className="justify-between">
        <Tabs label="Pagine" chosen={page} onChoose={setPage} all={[{ id: 'order', name: 'Ordina' }, { id: 'stockroom', name: 'Magazzino' }, { id: 'prices', name: 'Prezzi' }]} />
        <Segments size="small" label="Quali avvisi" chosen={which} onChoose={setWhich} all={[{ id: 'fix', name: 'Da sistemare', count: 3 }, { id: 'all', name: 'Tutti' }]} />
        <SearchField label="Cerca un prodotto" value={text} onChange={setText} />
      </Row>
      <Tabs
        label="Categorie" chosen={category} onChoose={setCategory}
        all={[{ id: 'all', name: 'Tutto', icon: Package }, { id: 'shelves', name: 'Scaffali', picture: <Cutout model="wall-shelf-large" /> }, { id: 'fridges', name: 'Frigoriferi', picture: <Cutout model="fridge-single-door" /> }, { id: 'checkouts', name: 'Casse', picture: <Cutout model="checkout-compact" />, why: 'Con il prossimo livello' }]}
      />
      <div className="flex gap-6">
        <Tabs size="stack" label="Reparti" chosen={group} onChoose={setGroup} all={[{ id: 'pantry', name: 'Dispensa', picture: <Cutout model="penne" /> }, { id: 'cold', name: 'Banco frigo', picture: <Cutout model="fresh-milk" /> }]} />
        <Tabs size="list" className="w-65" label="Voci" chosen={voice} onChoose={setVoice} all={[{ id: 'goods', name: 'Merci', icon: Warehouse }, { id: 'money', name: 'Conti', icon: Wallet }]} />
      </div>
    </Group>
  )
}

export function PicturesAndGoods() {
  return (
    <Group title="Immagini e merce">
      <div className="grid grid-cols-6 gap-3.5">
        <Tile className="p-2"><Miniature model="penne" className="h-24" /></Tile>
        <Tile className="p-2"><Miniature model="spaghetti" className="h-24"><Badge className="absolute top-1.5 right-1.5">20 pezzi</Badge></Miniature></Tile>
        {['spaghetti', 'rice', 'olive-oil', 'paper-bags', 'sugar', 'eggs'].map((id) => <Tile key={id} className="p-2"><Miniature model={id} crate className="h-24" /></Tile>)}
        <Tile className="p-2"><Miniature model="wall-shelf-small" tone="loss" className="h-24"><Corner icon={Move} /></Miniature></Tile>
        <Tile className="p-2"><Picture tone="you" className="h-24"><Photo of="owner" /><ChosenMark /></Picture></Tile>
        <Tile className="p-2"><Picture tone="missed" className="h-24"><Shelf /><Cutout model="rice" className="absolute bottom-6 left-1/2 h-16 -translate-x-1/2" /></Picture></Tile>
        <Tile className="p-2"><StepNumber>{1}</StepNumber><Picture className="h-24"><Photo of="crates" /></Picture></Tile>
        {(['truck', 'stockroom', 'line', 'sign', 'floor'] as const).map((of) => <Tile key={of} className="p-2"><Picture className="h-24"><Photo of={of} /></Picture></Tile>)}
        <Tile className="grid place-items-center p-2"><FillBar value={11} of={20} className="w-full" /><FillBar value={40} of={100} tone="plain" className="w-full" /></Tile>
      </div>
      <div className="grid grid-cols-4 gap-3.5">
        <ModuleTile picture={<Cutout model="salt" />} name="Sale" units={60} holds={125} amount="60 su 125" onClick={nothing} />
        <ModuleTile picture={<Cutout model="spaghetti" />} name="Spaghetti" units={60} holds={100} amount="60 su 100" only="Solo questo" onClick={nothing} />
        <ModuleTile chosen picture={<Cutout model="olive-oil" />} name="Olio d’oliva" units={24} holds={66} amount="24 su 66" onClick={nothing} />
        <EmptySpot onClick={nothing} className="h-22 low:h-20">Metti un prodotto</EmptySpot>
      </div>
      <div className="grid grid-cols-6 gap-3.5">
        <ProductTile picture={<Cutout model="penne" />} name="Penne" note="fino a 20" onClick={nothing} />
        <ProductTile chosen picture={<Cutout model="lactose-free-milk" />} name="Latte senza lattosio" note="ne hai già 30" onClick={nothing} />
        <ProductTile picture={<Cutout model="rice" />} name="Riso" note="fino a 20" why="Vuole il frigo" onClick={nothing} />
        <ActionTile icon={ArrowLeftRight} picture={<Cutout model="flour" />} onClick={nothing}>Cambia prodotto</ActionTile>
        <ActionTile icon={Undo2} picture={<Photo of="stockroom" />} why="Non c’è niente da riportare" onClick={nothing}>Riporta in magazzino</ActionTile>
        <ActionTile chosen picture={<Cutout model="structure-wall" />} onClick={nothing}>Muri</ActionTile>
      </div>
    </Group>
  )
}

export function Marks() {
  const [name, setName] = useState('Mercato di Sant’Anna'), [tint, setTint] = useState(24)
  return (
    <Group title="Segni, colori, caselle">
      <Row className="gap-5">
        <NoticeMark level="urgent" /><NoticeMark level="warning" /><NoticeMark level="info" /><NoticeMark small level="urgent" /><NoticeMark small level="warning" /><NoticeMark small level="info" />
        <span className="chosen strong rounded-[9px] px-2.5 py-0.75">3 ripiani scelti</span>
        <BarButton icon={BellRing} on onClick={nothing}>Acceso</BarButton><BarButton icon={ChevronDown} byKey="R" onClick={nothing}>Ruota</BarButton>
      </Row>
      <div className="grid grid-cols-[1fr_1fr] gap-6">
        <TextField alone label="Il nome dell’insegna" most={24} value={name} onChange={setName} />
        <Tile className="grid grid-cols-6 gap-2.25 p-3 pb-3.5">
          {[24, 25, 26, 27, 28, 29].map((one) => <Swatch key={one} color={TINTS[one].color} ink={TINTS[one].ink} name={`Colore ${one}`} chosen={one === tint} why={one === 25 ? 'già scelto nell’altra riga' : null} onClick={() => setTint(one)} />)}
        </Tile>
      </div>
      <Said>Una scritta secondaria sta sul vassoio così.</Said>
      <div className="h-32"><Empty action={{ text: 'Vai a Ordina', onClick: nothing }}>Nessun ordine inviato.</Empty></div>
    </Group>
  )
}
