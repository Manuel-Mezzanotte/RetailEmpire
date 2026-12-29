'use client'

import { ArrowLeftRight, ArrowRight, Hammer, LayoutGrid, Move, Plus, ShoppingBasket, ShoppingCart, Tag, Truck, Undo2, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { BUILT_PHASE, FURNITURE, nameOf, PRODUCTS } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { BarPage } from '@/shared/pages/bar'
import {
  ActionTile, Amount, Badge, Button, Card, Catalog, CatalogTitle, Choices, Cutout, FillBar, Miniature, Photo, Picture, PriceTag, ProductTile, Quantity, Scroller, SearchField, Shelf, ShortName, Tablet, Tabs, Tile,
} from '@/ui'

export type WindowName = 'card' | 'sale' | 'pick' | 'order' | 'build'

const nothing = (): void => {}
const BAR: BarPage = { page: 'bar', at: 67_200_000, minute: 67_200_000, day: 1, year: 1, paused: false, state: 'open', balance: 8_720, level: 3, xp: 40, xpNeeded: 100, points: 0, avatar: 0, bell: { unread: 0, worst: null, fresh: [] } }
const it = (id: CatalogId): string => nameOf(id).it
const GOODS = PRODUCTS.filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => id), SHELF = 'wall-shelf-small'

/** Una finestra intera, con i dati scritti a mano: serve a guardare i mattoni accanto alla tavola, non a giocare. */
export function WindowPage({ which }: { readonly which: WindowName }) {
  return (
    <main className="relative h-full bg-[url(/photos/line.webp)] bg-cover">
      {which === 'order' || which === 'build' ? <Page of={which} /> : <div className="absolute top-15 right-3.5 bottom-4 flex flex-col low:top-13">{{ card: <ShelfCard />, sale: <SaleCard />, pick: <PickCard /> }[which]}</div>}
    </main>
  )
}

/** e-negozio.webp, 1: lo scaffale pieno a metà. */
function ShelfCard() {
  const fact = (picture: ReactNode, number: number, words: string, full?: ReactNode) => (
    <Tile className="col-span-3 grid h-24.5 grid-cols-[74px_1fr] items-center gap-3 p-2 pr-3 leading-[1.08] font-semibold"><Picture className="h-full">{picture}</Picture><div><b className="strong block text-[40px] leading-[0.92] tracking-[-0.03em]">{number}</b>{words}{full}</div></Tile>
  )
  return (
    <Card name="Scaffale a parete piccolo 4" onFind={nothing} onClose={nothing}>
      <Tile className="col-span-3 row-span-2 h-52 p-2">
        <Picture className="h-full"><Shelf /><Cutout model="penne" className="absolute bottom-5.75 left-3 h-32" /><b className="strong absolute top-3.5 right-4 text-[22px]">Penne</b><PriceTag className="absolute right-3 bottom-1.25 text-xl leading-tight">1,30 €</PriceTag></Picture>
      </Tile>
      {fact(<Cutout model={SHELF} />, 11, 'su 20', <FillBar value={11} of={20} className="mt-1.5" />)}
      {fact(<Photo of="stockroom" at="38% 50%" />, 72, 'in magazzino')}
      <Button tone="main" size="large" wide photo={<Photo of="owner" />} onClick={nothing} className="mb-1">Rifornisci</Button>
      <ActionTile icon={ArrowLeftRight} picture={<><Cutout model="rice" className="absolute bottom-1.5 left-4 h-11" /><Cutout model="flour" className="absolute bottom-1.5 left-11.5 h-11" /></>} onClick={nothing} className="col-span-2">Cambia prodotto</ActionTile>
      <ActionTile icon={Undo2} picture={<Photo of="stockroom" />} onClick={nothing} className="col-span-2">Riporta in magazzino</ActionTile>
      <ActionTile icon={Move} picture={<Cutout model={SHELF} />} onClick={nothing} className="col-span-2">Sposta</ActionTile>
      <div className="flex items-center justify-between pt-1 pl-1.5"><span className="text-muted-foreground">Pagato 150 €</span><Button tone="danger" icon={Tag} onClick={nothing}>Vendi</Button></div>
    </Card>
  )
}

/** e-negozio.webp, 3: la conferma di vendita. */
function SaleCard() {
  return (
    <Card name="Scaffale a parete piccolo 4" onClose={nothing} bottom={<Choices wide other={{ text: 'Annulla', onClick: nothing }} main={{ text: 'Vendi per 45,00 €', icon: Tag, onClick: nothing }} />}>
      <Tile money="gain" className="grid grid-cols-[132px_1fr] items-center gap-4.5 p-2.25"><Miniature model={SHELF} className="h-37.5" /><div><b className="strong text-[19px]">Ti tornano</b><Amount cents={4_500} className="block text-[52px] leading-[1.05] tracking-[-0.04em]" /><span className="text-muted-foreground">Pagato 150 €</span></div></Tile>
      <Tile className="grid grid-cols-[96px_30px_118px_1fr] items-center gap-2 p-2.25"><Miniature model="penne" className="h-21" /><ArrowRight size={28} strokeWidth={3} className="text-muted-foreground" /><Picture className="h-21"><Photo of="stockroom" /></Picture><div className="pl-2 leading-tight font-semibold"><b className="strong text-xl">11 penne</b><br />vanno in magazzino</div></Tile>
    </Card>
  )
}

/** e-negozio.webp, 2: «Che cosa ci metti?». Il catalogo scorre, titolo e domanda restano fermi. */
function PickCard() {
  const [chosen, setChosen] = useState<CatalogId>('penne')
  return (
    <Card name="Scaffale a parete piccolo 4" onClose={nothing}>
      <h3 className="strong pl-1.5 text-[23px] leading-none">Che cosa ci metti?</h3>
      <div className="flex h-104.5"><Scroller><div className="grid grid-cols-3 gap-x-3.25 gap-y-3.5">{GOODS.map((id) => <ProductTile key={id} picture={<Cutout model={id} />} name={it(id)} note="fino a 20" chosen={id === chosen} onClick={() => setChosen(id)} />)}</div></Scroller></div>
    </Card>
  )
}

const SECTIONS = [{ id: 'build', name: 'Costruisci', icon: Hammer }, { id: 'order', name: 'Prodotti', icon: ShoppingBasket }, { id: 'finance', name: 'Finanze', icon: Wallet }] as const

/** e-prodotti.webp, 1, ed e-costruisci.webp, 1: le due pagine grandi. */
function Page({ of }: { readonly of: 'order' | 'build' }) {
  const pages = of === 'order'
    ? <Tabs label="Pagine" chosen="order" onChoose={nothing} all={[{ id: 'order', name: 'Ordina' }, { id: 'stockroom', name: 'Magazzino' }, { id: 'prices', name: 'Prezzi' }]} />
    : (
      <Tabs
        label="Categorie" chosen="all" onChoose={nothing}
        all={[{ id: 'all', name: 'Tutto', icon: LayoutGrid }, ...([['Scaffali', 'wall-shelf-large'], ['Frigoriferi', 'fridge-single-door'], ['Casse', 'checkout-compact'], ['Magazzino', 'storage-rack-small'], ['Strutture', 'structure-door']] as const).map(([name, model]) => ({ id: name, name, picture: <Cutout model={model} /> }))]}
      />
    )
  return <Tablet symbol={0} sections={SECTIONS} open={of} name="Prodotti" onSection={nothing} bar={BAR} onPause={nothing} onClose={nothing} pages={pages}>{of === 'order' ? <Order /> : <Build />}</Tablet>
}

function Order() {
  const inCart: Partial<Record<CatalogId, number>> = { spaghetti: 1, penne: 2, rice: 1 }
  const tile = (id: CatalogId) => {
    const crates = inCart[id] ?? 0
    return (
      <li key={id} className="tile grid grid-rows-[108px_auto_auto_44px] gap-1.75 p-2 pb-3.25 leading-[1.15] low:grid-rows-[88px_auto_auto_42px]">
        <Miniature model={id}>{crates > 0 && <Badge className="absolute top-0 right-0 py-0.75">{crates * 24} pezzi</Badge>}</Miniature>
        <div className="flex items-baseline justify-between gap-1.5 px-1 text-lg leading-[1.15]"><ShortName className="min-w-0">{it(id)}</ShortName><b className="strong whitespace-nowrap">12,00 €</b></div>
        <p className="flex gap-2 px-1 whitespace-nowrap text-muted-foreground">24 pezzi, ne hai 95{id === 'rice' && <b className="strong flex gap-1 text-foreground"><Truck size={18} />10</b>}</p>
        {crates > 0 ? <Quantity size="large" value={crates} less={{ label: 'Meno', onClick: nothing }} more={{ label: 'Più', onClick: nothing }} className="px-0.5" /> : <Button wide icon={Plus} onClick={nothing} className="mx-0.5 h-10.5 w-auto">Aggiungi</Button>}
      </li>
    )
  }
  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] gap-3.5 low:gap-2.5">
      <div className="flex items-center justify-between">
        <Tabs size="tall" label="Reparti" chosen="pantry" onChoose={nothing} all={[{ id: 'pantry', name: 'Dispensa', picture: <Cutout model="penne" /> }, { id: 'cold', name: 'Banco frigo', picture: <Cutout model="fresh-milk" /> }, { id: 'supplies', name: 'Materiali', picture: <Cutout model="paper-bags" /> }]} />
        <SearchField label="Cerca un prodotto" value="" onChange={nothing} />
      </div>
      <Catalog columns="order">{GOODS.slice(0, 10).map(tile)}<CatalogTitle>Banco frigo</CatalogTitle>{GOODS.slice(10).map(tile)}</Catalog>
      <Tile className="mb-1 flex items-center gap-4 py-2.25 pr-2.25 pl-3.5 low:py-1.5">
        {(['spaghetti', 'penne', 'rice'] as const).map((id) => <Miniature key={id} model={id} className="size-14.5 low:size-11" />)}
        <div className="mr-auto leading-tight"><b className="strong text-xl">Carrello</b><br /><span className="text-muted-foreground">3 prodotti, 4 colli</span></div>
        <div className="text-right leading-tight"><b className="strong text-[28px] leading-none tracking-[-0.02em]">67,50 €</b><br /><span className="text-muted-foreground">trasporto compreso</span></div>
        <Button tone="main" icon={ShoppingCart} onClick={nothing} className="mb-1.5">Guarda e paga</Button>
      </Tile>
    </div>
  )
}

function Build() {
  const models = FURNITURE.filter(({ phase, stands }) => phase <= BUILT_PHASE && stands !== 'yard')
  return (
    <div className="flex h-full flex-col">
      <Catalog columns="build">
        {models.map(({ id }, at) => (
          <li key={id} className="tile grid grid-rows-[140px_auto_auto_44px] gap-1.75 p-2 pb-3 leading-[1.15] low:grid-rows-[96px_auto_auto_44px]">
            <Miniature model={id} />
            <ShortName most={25} className="px-1.25 text-lg leading-[1.15]">{it(id)}</ShortName>
            <p className="px-1.25 text-muted-foreground">2 × 1, fino a 2 prodotti</p>
            <div className="flex items-center justify-between pr-0.75 pl-1.25"><b className="strong text-[22px] tracking-[-0.02em]">{at % 3 ? '380 €' : '1.250 €'}</b>{at % 3 ? <Button onClick={nothing}>Compra</Button> : <span className="text-right leading-[1.05] text-muted-foreground">ti mancano<br /><b className="strong text-foreground">610 €</b></span>}</div>
          </li>
        ))}
      </Catalog>
    </div>
  )
}
