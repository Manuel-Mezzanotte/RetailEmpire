// I cataloghi rotti apposta, ognuno in un punto solo. Accanto a ogni controllo, le prime parole della sua frase, ciò di cui deve accorgersi.
import assert from 'node:assert/strict'
import path from 'node:path'
import { codes, FILE_NAMES, readTable, type FileName, type Files } from '../../scripts/rules/catalog/csv'
import { readSources, type Sources } from '../../scripts/rules/catalog/read'
import type { Documents } from '../../scripts/rules/catalog/view'

/** I file e i documenti veri. */
export const REAL = readSources(path.resolve(import.meta.dirname, '../..')) as Sources & { readonly documents: Documents }
assert.ok(REAL.documents, 'per queste prove ci vogliono la guida, i capitoli e CATALOGO.md')

/** Il testo degli otto file e di CATALOGO.md, da cambiare. */
interface Texts { readonly files: Record<FileName, string>; page: string }
export type Change = (texts: Texts) => void
type Cell = string | ((old: string) => string)

/** I file e i documenti dopo queste modifiche, fatte solo in memoria. */
export function changed(...changes: readonly Change[]): typeof REAL {
  const texts: Texts = { files: Object.fromEntries(FILE_NAMES.map((file) => [file, REAL.files[file].text])) as Record<FileName, string>, page: REAL.documents.page }
  for (const change of changes) change(texts)
  const files = Object.fromEntries(FILE_NAMES.map((file) => [file, texts.files[file] === REAL.files[file].text ? REAL.files[file] : readTable(texts.files[file])]))
  return { ...REAL, files: files as unknown as Files, documents: { ...REAL.documents, page: texts.page } }
}

/** Cambia qualche cella di una voce, trovata dal suo `id` o dal suo codice. */
export const set = (file: FileName, id: string, cells: Readonly<Record<string, Cell>>): Change => (texts) => {
  const lines = texts.files[file].split('\n'), columns = lines[0].split(';'), names = [columns.indexOf('id'), columns.indexOf('codice')]
  const at = lines.findIndex((line) => names.some((name) => line.split(';')[name] === id)), row = lines[at]?.split(';')
  assert.ok(row, `${file}.csv: ${id} non c’è`)
  for (const [column, to] of Object.entries(cells)) {
    assert.ok(columns.includes(column), `${file}.csv: la colonna ${column} non c’è`)
    row[columns.indexOf(column)] = typeof to === 'string' ? to : to(row[columns.indexOf(column)])
  }
  texts.files[file] = lines.with(at, row.join(';')).join('\n')
}
const remove = (file: FileName, code: string): Change => (texts) => {
  const lines = texts.files[file].split('\n'), kept = lines.filter((line) => !line.split(';').slice(0, 2).includes(code))
  assert.equal(kept.length, lines.length - 1, `${file}.csv: ${code}`)
  texts.files[file] = kept.join('\n')
}
/** Cambia un pezzo di testo, che deve esserci. */
const swap = (from: string, to: string) => (old: string): string => {
  assert.ok(old.includes(from), `«${from}» non c’è`)
  return old.replace(from, to)
}
const after = (more: string) => (old: string): string => old + more
const before = (more: string) => (old: string): string => more + old
const inText = (file: FileName, from: string, to: string): Change => (texts) => { texts.files[file] = swap(from, to)(texts.files[file]) }
const inPage = (from: string, to: string): Change => (texts) => { texts.page = swap(from, to)(texts.page) }
const dearer = (price: string): string => (Number(price) * 1.6).toFixed(2)

type Case = readonly [name: string, ...changes: Change[]]
export const BROKEN: Readonly<Record<string, readonly Case[]>> = {
  'Gli otto file hanno': [
    ['intestazione', inText('nodi', 'richiede', 'requisiti')],
    ['una colonna in meno in una riga', inText('ruoli', ';lavora;108-111;', ';lavora;')],
    ['parentesi quadre', set('arredi', '001', { note: '[posa=pavimento]' })],
    ['apostrofo dritto', set('arredi', '001', { note: "l'asse" })],
    ['spazi doppi', set('prodotti', 'rice', { note: 'due  spazi' })],
  ],
  'Le celle vuote': [
    ['nome vuoto', set('arredi', '001', { nome_en: '' })],
    ['struttura: muro senza misura', set('struttura', 'structure-low-wall', { largo: '' })],
    ['spazio senza ripiani', set('arredi', '070', { spazio: '10' })],
    ['un materiale senza ambiente', set('materiali', 'paper-bags', { ambiente: '' })],
  ],
  'Gli id sono': [
    ['id maiuscolo', set('prodotti', 'rice', { id: 'Rice' })],
    ['id ripetuto fra due file', set('arredi', '280', { id: 'rice' })],
    ['id con il prefisso di un altro', set('arredi', '280', { id: 'node-bin' })],
    ['un materiale con l’id di un prodotto', set('materiali', 'paper-bags', { id: 'rice' })],
    ['struttura: id senza prefisso', set('struttura', 'structure-low-wall', { id: 'low-wall' })],
  ],
  'Nessun nome ripetuto': [
    ['nome ripetuto', set('prodotti', 'rice', { nome_en: 'Penne' })],
    ['etichetta ripetuta', set('prodotti', 'rice', { etichetta_it: 'PENNE' })],
  ],
  'I numeri sono numeri': [
    ['un solo decimale', set('prodotti', 'rice', { costo: '2.0' })],
    ['un materiale con un solo decimale', set('materiali', 'paper-bags', { costo: '0.1' })],
    ['un collo da niente', set('materiali', 'paper-bags', { pezzi_collo: '0' })],
    ['attrattiva con la virgola', set('arredi', '004', { attrattiva: '1.5' })],
    ['fonte sconosciuta', set('arredi', '004', { fonte: 'boh' })],
    ['Manuel senza data', set('prodotti', 'beer', { note: '' })],
    ['struttura: misura sconosciuta', set('struttura', 'structure-low-wall', { misura: 'metro' })],
    ['struttura: muro con una profondità', set('struttura', 'structure-low-wall', { profondo: '1' })],
  ],
  'Un elenco usa': [
    ['elenco con uno spazio', set('nodi', 'node-tall-shelf', { apre_1: '003, 014' })],
    ['elenco con una virgola in fondo', set('nodi', 'node-fish', { richiede: 'node-dairy,' })],
    ['elenco in disordine', set('forme', 'shape-jug', { arredi_adatti: '013-015,001-010' })],
    ['una forma che nomina un codice vuoto', set('forme', 'shape-deli-tray', { arredi_adatti: '016-020,025,026,052-055' })],
  ],
  'Nella colonna dei dati': [
    ['parola sconosciuta', set('arredi', '004', { dati: after(' lucido=sì') })],
    ['parola ripetuta', set('arredi', '004', { dati: after(' luce=40') })],
    ['valore del tipo sbagliato', set('arredi', '133', { dati: swap('scena=sì', 'scena=1') })],
    ['cestini contati, come prima della decisione 101', set('arredi', '175', { dati: swap('offre=cestino', 'offre=10') })],
    ['struttura: parola degli arredi', set('struttura', 'structure-column', { dati: 'luce=30' })],
    ['parola degli arredi in un prodotto', set('prodotti', 'rice', { dati: 'luce=30' })],
  ],
  'I 266 arredi hanno': [
    ['nome diverso dalla guida', set('arredi', '004', { nome_it: 'Scaffale basso' })],
    ['un arredo in meno', remove('arredi', '280')],
    ['un codice vuoto che torna', set('arredi', '061', { codice: '060' })],
    ['una nota che nomina un codice vuoto', set('arredi', '052', { note: 'Si mette accanto al 055.' })],
    ['un nodo che nomina un codice vuoto', set('nodi', 'node-tvs', { testo_1: after(' Serve il 184.') })],
    ['la vetrina con il nome della guida', set('arredi', '053', { nome_it: 'Banco servito lungo a due postazioni' })],
    ['un’altra categoria', set('arredi', '088', { categoria: 'Elettronica' })],
  ],
  'Tutto ciò che si vende': [
    ['un arredo del laboratorio', set('arredi', '138', { note: 'Qui si impasta il pane.' })],
    ['un ruolo che consegna', set('ruoli', 'role-stocker', { mansioni: 'Consegna i colli prenotati.' })],
    ['un nodo con il campione', set('nodi', 'node-tvs', { testo_1: after(' In sala c’è un campione.') })],
    ['un camerino che torna', set('arredi', '191', { nome_en: 'Fitting room' })],
    ['una vetrina chiusa a chiave', set('arredi', '080', { note: 'La merce sta in una vetrina chiusa.' })],
    ['l’inventario che torna', set('ruoli', 'role-security-manager', { mansioni: 'Coordina le guardie e segue gli ammanchi.' })],
    ['il terminale nell’armadietto', set('arredi', '152', { note: 'Accorcia l’inventario.' })],
    ['una telecamera che registra', set('arredi', '165', { note: after(' Registra i furti (SQ-134).') })],
    ['un furto che si rivede', set('nodi', 'node-surveillance', { testo_1: after(' La sera il furto si rivede.') })],
    ['una vetrina che si serve da dietro', set('arredi', '052', { accesso_addetti: 'retro' })],
    ['una vetrina con la sua persona', set('arredi', '053', { serve_addetto: 'sì' })],
    ['un angolo che deve toccare', set('arredi', '054', { dati: before('tocca=052,053 ') })],
  ],
  'Prezzi e misure scritti': [
    ['prezzo della guida', set('arredi', '001', { prezzo: '160' })],
    ['attrattiva della guida', set('arredi', '002', { attrattiva: '2' })],
  ],
  'I progetti di parcheggio': [
    ['prezzo di una corsia', set('arredi', '267', { prezzo: '200' })],
    ['una curva più cara di una corsia', set('arredi', '268', { prezzo: '100' })],
    ['un raccordo che non torna con l’esempio', set('arredi', '269', { prezzo: '650' })],
  ],
  'Gli altri prezzi stanno': [
    ['fuori dalla fascia', set('arredi', '134', { prezzo: '900' })],
  ],
  'Nella stessa serie': [
    ['un varco doppio che non conviene', set('arredi', '169', { prezzo: '3600' })],
    ['serie senza ordine', set('arredi', '089', { spazio: '2' })],
  ],
  'Nessun arredo perde': [
    ['025 com’era', set('arredi', '025', { spazio: '30' })],
    ['039 com’era', set('arredi', '039', { spazio: '20' })],
    ['063 più piccolo di due 061', set('arredi', '063', { spazio: '19' })],
    ['071 com’era', set('arredi', '071', { attrattiva: '13' })],
    ['214 com’era', set('arredi', '214', { attrattiva: '1' })],
    ['224 com’era', set('arredi', '224', { attrattiva: '5' })],
    ['lampada che costa di più e illumina meno', set('arredi', '246', { dati: 'raggio=2', attrattiva: '1' })],
  ],
  'Ogni arredo ha uno degli otto': [
    ['a parete con profondità 1', set('arredi', '167', { profondo: '1' })],
    ['appoggiato su niente', set('arredi', '145', { dati: '' })],
    ['appoggiato su ciò che arriva dopo', set('arredi', '145', { dati: 'su=153' })],
  ],
  'Chi espone merce ha un lato': [
    ['scaffale senza lato clienti', set('arredi', '004', { accesso_clienti: 'nessuno' })],
    ['deposito con lato clienti', set('arredi', '119', { accesso_clienti: 'fronte' })],
    ['cassa senza lato clienti', set('arredi', '108', { accesso_clienti: 'nessuno' })],
    ['cassa che nessuno può rifornire', set('arredi', '112', { accesso_addetti: 'nessuno' })],
  ],
  'Ogni arredo che espone merce dice': [
    ['senza luce', set('arredi', '004', { dati: '' })],
    ['ante oltre i ripiani', set('arredi', '016', { dati: swap('1-5', '1-6') })],
    ['ante che mancano', set('arredi', '033', { dati: swap(' ante-girevoli=1-2,6-7', '') })],
  ],
  'Un arredo o serve': [
    ['effetto che nessuno spiega', set('arredi', '170', { note: '' })],
    ['di scena ma con attrattiva', set('arredi', '158', { attrattiva: '2' })],
    ['257 non più di scena', set('arredi', '257', { dati: swap(' scena=sì', '') })],
    ['lampada senza attrattiva', set('arredi', '247', { attrattiva: '0' })],
  ],
  'Nessun arredo si compra prima': [
    ['245 di nuovo in fase 1', set('arredi', '245', { fase: '1' })],
  ],
  'I posti a sedere': [
    ['una panca dove si aspetta', set('arredi', '187', { dati: 'posti=3' })],
    ['divano da tre', set('arredi', '140', { dati: 'posti=3' })],
  ],
  'Ogni arredo appartiene': [
    ['famiglia con parti diverse', set('arredi', '004', { parti_colorabili: 'struttura' })],
  ],
  'Capienza = parte intera': [
    ['pasta più grande', set('prodotti', 'spaghetti', { ingombro: '1.1' })],
    ['telefoni a 2', set('prodotti', 'smartphones', { ingombro: '2' })],
  ],
  'Su ogni arredo di sala': [
    ['scaffale che promette troppo', set('arredi', '004', { spazio: '200' })],
    ['forma più larga del ripiano', set('forme', 'shape-box', { larga_cm: '90' })],
  ],
  '24 reparti con dieci': [
    ['nome di un prodotto', set('prodotti', 'rice', { nome_it: 'Riso integrale' })],
    ['un alcolico in meno', remove('prodotti', 'red-wine')],
    ['conteggio di un reparto', set('reparti', 'dept-fruit', { prodotti: '10' })],
  ],
  '45 varianti': [
    ['variante in fase 4', set('prodotti', 'kefir', { fase: '4' })],
  ],
  'Etichette in maiuscolo': [
    ['etichetta di 15 caratteri', set('prodotti', 'rice', { etichetta_it: 'RISO BIANCHISSI' })],
    ['un materiale in minuscolo', set('materiali', 'paper-bags', { etichetta_en: 'Paper bags' })],
  ],
  'Due prodotti con la stessa': [
    ['taglieri come il cioccolato', set('prodotti', 'cutting-boards', { colore: 'marrone' })],
    ['due uguali nello stesso reparto', set('prodotti', 'penne', { forma: 'shape-pasta-pack', colore: 'blu' })],
  ],
  'Il colore di ogni prodotto': [
    ['colore che non c’è', set('prodotti', 'rice', { colore: 'fucsia' })],
    ['un materiale di un colore che non c’è', set('materiali', 'paper-bags', { colore: 'avana' })],
  ],
  'Chi non è grande': [
    ['misure fuori scala', set('prodotti', 'tablets', { dati: (data) => data.replace(/misure=\S+/, 'misure=90x1x90') })],
  ],
  'Ogni prodotto dice quanto': [
    ['simile di nessuno', set('prodotti', 'rice', { dati: 'simili=flour' })],
    ['richiesta sconosciuta', set('prodotti', 'rice', { richiesta: 'altissima' })],
  ],
  'Costi e prezzi scritti': [
    ['costo del latte', set('prodotti', 'fresh-milk', { costo: '0.61' })],
  ],
  'Ogni prodotto si vende': [
    ['margine del 20%', set('prodotti', 'toasters', { costo: '28.00' })],
  ],
  'Margine e prezzo medio': [
    ['reparto troppo caro', ...['beer', 'red-wine', 'white-wine', 'sparkling-wine'].map((id) => set('prodotti', id, { costo: dearer, prezzo: dearer }))],
  ],
  'Il mezzo di trasporto': [
    ['una bicicletta come il resto', set('prodotti', 'bicycles', { trasporto: 'carrello' })],
    ['un ingombrante in più', set('prodotti', 'lamps', { ingombro: '20', pezzi_collo: '1', trasporto: 'ingombrante' })],
    ['mezzo sbagliato', set('prodotti', 'tablets', { trasporto: 'cestino' })],
    ['collo troppo grande', set('prodotti', 'watering-cans', { pezzi_collo: '30' })],
  ],
  'Ogni prodotto ha, nella sua fase': [
    ['nessun posto dove esporlo', set('forme', 'shape-broom', { arredi_adatti: '001-003' })],
    ['prodotto prima del suo arredo', set('prodotti', 'brooms', { fase: '2' })],
  ],
  'Chi apre un prodotto': [
    ['salumi che la loro vetrina non tiene', set('forme', 'shape-deli-tray', { arredi_adatti: '016-020,025,026,053,054' })],
    ['vetrina dei salumi in un altro nodo', set('nodi', 'node-cured-meats', { apre_1: swap('052,', '') })],
    ['arredo che arriva dopo il prodotto', set('arredi', '052', { fase: '4' })],
    ['latticini che non dicono del frigo', set('nodi', 'node-dairy', { dati_1: '' })],
  ],
  'Ogni prodotto si può esporre': [
    ['arredo consigliato che non va', set('reparti', 'dept-meat-fish', { arredo_consigliato: '023' })],
  ],
  'Ogni forma ha almeno': [
    ['conteggio di una forma', set('forme', 'shape-box', { prodotti: '11' })],
    ['una forma senza prodotti', set('forme', 'shape-cheese-wedge', { prodotti: '0', varianti: '0' }), ...['parmesan', 'pecorino', 'gorgonzola', 'aged-cheese'].map((id) => set('prodotti', id, { forma: 'shape-tub' }))],
    ['arredo che non espone niente', set('forme', 'shape-bananas', { arredi_adatti: '036-040,043' })],
    ['un prodotto alla cassa', set('forme', 'shape-bananas', { arredi_adatti: '036-040,108' })],
    ['le buste su uno scaffale', set('forme', 'shape-bag-bundle', { arredi_adatti: '001,108-113' })],
    ['le buste contate fra i prodotti', set('forme', 'shape-bag-bundle', { prodotti: '1' })],
    ['le buste in fase 2', set('forme', 'shape-bag-bundle', { fase: '2' })],
  ],
  'Ogni cassa, con il cassiere': [
    ['una cassa da 600 buste', set('arredi', '108', { spazio: '60' })],
    ['una cassa che non tiene niente', set('arredi', '109', { ambiente: '', ripiani: '', spazio: '' })],
    ['una cassa fredda', set('arredi', '110', { ambiente: 'freddo' })],
    ['una cassa dove le buste non entrano', set('forme', 'shape-bag-bundle', { arredi_adatti: '108-110,112,113' })],
    ['un’isola con un ripiano solo', set('arredi', '113', { ripiani: '1' })],
    ['le buste alla postazione di assistenza', set('arredi', '114', { ambiente: 'normale', ripiani: '1', spazio: '50' })],
    ['un collo da 200', set('materiali', 'paper-bags', { pezzi_collo: '200' })],
  ],
  'Ogni materiale si può': [
    ['un collo troppo grande', set('materiali', 'paper-bags', { pezzi_collo: '400' })],
    ['un materiale da tenere al gelo', set('materiali', 'paper-bags', { ambiente: 'gelo' })],
  ],
  '11 ruoli': [
    ['postazione mancante', set('ruoli', 'role-cashier', { postazione: '108-110' })],
    ['due divise uguali', set('ruoli', 'role-cleaner', { divisa: 'giacca blu, distintivo dorato, berretto con visiera' })],
    ['postazione dopo il ruolo', set('ruoli', 'role-department-manager', { fase: '3' })],
    ['un ruolo che cambia tipo', set('ruoli', 'role-guard', { tipo: 'decide' })],
  ],
  'Nomi, prezzi e misure sono': [
    ['struttura: prezzo diverso dal cap. 2', set('struttura', 'structure-low-wall', { prezzo: '12' })],
    ['struttura: piani più cari in un livello solo', set('struttura', 'structure-fourth-floor', { prezzo: '45' })],
    ['struttura: ingresso di tre bordi', set('struttura', 'structure-door', { largo: '3' })],
    ['struttura: tetto che si paga a pezzo', set('struttura', 'structure-glass-roof', { misura: 'pezzo' })],
    ['struttura: scala più corta', set('struttura', 'structure-stairs', { profondo: '5' })],
    ['struttura: montacarichi più largo dell’ascensore', set('arredi', '135', { largo: '3' })],
    ['struttura: nome diverso', set('struttura', 'structure-low-wall', { nome_it: 'Muro basso' })],
    ['struttura: terreno più stretto', set('struttura', 'lot-medium', { largo: '20' })],
    ['struttura: voce tolta', remove('struttura', 'structure-column')],
    ['struttura: un id diverso da quello del cap. 2', set('struttura', 'structure-flat-roof', { id: 'structure-thatched-roof' })],
    ['struttura: ascensore senza il prezzo per piano', set('struttura', 'structure-elevator', { dati: '' })],
  ],
  'I prezzi dei terreni': [
    ['prezzo di un terreno', set('struttura', 'lot-small', { prezzo: '3500' })],
    ['scala mobile fuori fascia', set('struttura', 'structure-escalator', { prezzo: '20000' })],
    ['ascensore troppo caro con cinque livelli', set('struttura', 'structure-elevator', { dati: 'prezzo-piano=25000' })],
  ],
  'Muri, finestre, vetrate': [
    ['vetrata aperta da un nodo', set('struttura', 'structure-window', { nodo: 'node-window-displays' })],
    ['vetrata in fase 2', set('struttura', 'structure-window', { fase: '2' })],
    ['porta interna in fase 2', set('struttura', 'structure-interior-door', { fase: '2' })],
    ['insegna grande più cara', set('struttura', 'structure-store-sign-large', { prezzo: '950' })],
    ['insegna media in fase 1', set('struttura', 'structure-store-sign-medium', { fase: '1' })],
  ],
  '13 rami': [
    ['costo di un nodo', set('nodi', 'node-dairy', { costi: '1+2+4' })],
    ['costo senza il punto del nodo che manca', set('nodi', 'node-advanced-storage', { costi: '1' })],
    ['posto vuoto in mezzo a una riga', set('nodi', 'node-staff-manager', { posto: '4' })],
    ['il nodo si chiama di nuovo Ritiro', set('nodi', 'node-bulky-goods-cart', { nome_it: 'Ritiro ingombranti' })],
    ['il nodo si chiama di nuovo Area di attesa', set('nodi', 'node-customer-corner', { nome_it: 'Area di attesa' })],
    ['il nodo si chiama di nuovo Camerino', set('nodi', 'node-mannequins', { nome_it: 'Camerino' })],
    ['un nodo di Sicurezza al prezzo della guida', set('nodi', 'node-security-tags', { costi: '1' })],
    ['un punto passato a un altro ramo', set('nodi', 'node-security-tags', { costi: '1' }), set('nodi', 'node-mannequins', { costi: '4' })],
    ['nome di un nodo', set('nodi', 'node-tall-storage-rack', { nome_it: 'Scaffale alto' })],
    ['il nodo si chiama di nuovo Vetrate', set('nodi', 'node-window-displays', { nome_it: 'Vetrate' })],
  ],
  'I costi di tutti gli anelli': [
    ['un punto in più in tutto', set('nodi', 'node-tvs', { costi: '4' })],
    ['un punto in meno in tutto', set('nodi', 'node-purchasing-clerk', { costi: '2' })],
  ],
  'Ogni nodo chiede': [
    ['requisito tolto', set('nodi', 'node-fish', { richiede: '' })],
  ],
  'Nessun requisito gira': [
    ['requisiti in tondo', set('nodi', 'node-storage-rack', { richiede: 'node-pallet-racking' })],
  ],
  'Ogni nodo descrive': [
    ['arredo che nessuno apre', set('nodi', 'node-tall-shelf', { apre_1: '003', testo_1: 'Arredo: scaffale a parete alto.' })],
    ['arredo aperto due volte', set('nodi', 'node-large-shelf', { apre_1: '002,003', testo_1: 'Arredi: scaffale a parete grande, scaffale a parete alto.' })],
    ['struttura: anello sbagliato', set('struttura', 'structure-low-wall', { anello: '3' })],
    ['struttura: nodo sbagliato', set('struttura', 'structure-column', { nodo: 'node-stairs' })],
    ['prodotto che l’anello non elenca', set('prodotti', 'jeans', { nodo: 'node-shirts' })],
    ['materiale che nessun anello apre', set('materiali', 'paper-bags', { nodo: 'node-cashier' })],
    ['anello senza testo', set('nodi', 'node-director', { testo_3: '' })],
  ],
  'Nessun anello è vuoto': [
    ['regola che non cita niente', set('nodi', 'node-priorities', { testo_1: 'Il giocatore decide.' })],
    ['solo arredi di scena', set('nodi', 'node-patrols', { testo_1: 'Arredo: armadio portachiavi.' })],
  ],
  'La frase di ogni anello': [
    ['frase che cita un nodo che non c’è', set('nodi', 'node-stocker', { testo_1: swap('«Carrello merci»', '«Carrello»') })],
    ['frase che dimentica un arredo', set('nodi', 'node-tall-shelf', { testo_1: 'Arredi: scaffale a parete alto.' })],
    ['frase che dimentica una scala mobile', set('nodi', 'node-second-floor', { testo_1: swap(', scala mobile doppia', '') })],
    ['frase che non nomina il terreno', set('nodi', 'node-large-lot', { testo_1: (text) => text.replace(/terreno grande/i, 'altro spazio') })],
    ['frase con un prodotto in più', set('nodi', 'node-jeans', { testo_1: 'Prodotti: jeans, camicie.' })],
    ['frase con il numero sbagliato', set('nodi', 'node-breakfast', { testo_1: swap('tutti i 10', 'tutti i 9') })],
  ],
  'Un anello che da solo': [
    ['serve dimenticato', set('nodi', 'node-dairy', { dati_1: '' })],
    ['serve di troppo', set('nodi', 'node-large-shelf', { dati_1: 'serve=node-cashier' })],
    ['serve che non basta', set('nodi', 'node-fridge-wall', { dati_1: 'serve=node-cashier' })],
    ['un’alternativa in meno', set('nodi', 'node-double-fridge', { dati_1: 'serve=node-dairy' })],
    ['alternative in ordine di punti sbagliato', set('nodi', 'node-double-fridge', { dati_1: 'serve=node-drinks/node-dairy' })],
    ['serve un nodo che non esiste', set('nodi', 'node-fridge-wall', { dati_1: 'serve=node-milk' })],
    ['serve l’anello sbagliato', set('nodi', 'node-floor-monitoring', { dati_5: swap('node-upper-floors:3', 'node-upper-floors:2') })],
    ['una guardia per vedere un piano', set('nodi', 'node-floor-monitoring', { dati_1: 'serve=node-guard' })],
    ['un piano che non c’è ancora', set('nodi', 'node-floor-monitoring', { dati_3: '' })],
    ['un cassiere per le casse automatiche', set('nodi', 'node-line-management', { dati_3: 'serve=node-cashier' })],
    ['solo il cassiere ha un posto fisso', set('nodi', 'node-restocking', { dati_1: 'serve=node-cashier' })],
    ['serve uno già richiesto', set('nodi', 'node-tablets', { dati_1: 'serve=node-phones' })],
  ],
  'Le tre strategie': [
    ['strategia più cara', set('nodi', 'node-meat', { costi: '2' })],
  ],
  'I gradini della delega': [
    ['un gradino di Sicurezza più economico', set('nodi', 'node-surveillance', { costi: '2' })],
    ['gradino più caro', set('nodi', 'node-order-proposal', { costi: '3' })],
  ],
  'Un nodo non arriva': [
    ['nodo prima della fase 3', set('nodi', 'node-guard', { fase: '2' })],
    ['nodo prima di quello che chiede', set('nodi', 'node-upper-floors', { fase: '3' })],
    ['variante senza la sua fase', set('nodi', 'node-dairy', { dati_2: swap('fase=5 ', '') })],
    ['serve che arriva dopo', set('nodi', 'node-stock-threshold', { dati_1: 'serve=node-order-proposal' })],
  ],
  'Prodotti e ruoli di ogni fase': [
    ['prodotto in un’altra fase', set('prodotti', 'drills', { fase: '3' })],
    ['fase troppo piena', ...codes('195-244').map((code) => set('arredi', code, { fase: '3' }))],
  ],
  'Il negozio di prova': [
    ['frigo fuori dalla fase 1', set('arredi', '017', { fase: '2' })],
  ],
  'Ogni regola citata': [
    ['regola inesistente in una nota', set('arredi', '004', { note: 'Vedi SQ-999.' })],
    ['regola inesistente nella pagina', inPage('(CO-54)', '(CO-854)')],
  ],
  'Le tabelle di CATALOGO.md': [
    ['una cifra cambiata nella pagina', inPage('| 3 | 75 | 50 |', '| 3 | 76 | 50 |')],
    ['un prezzo di struttura cambiato nel file', set('struttura', 'structure-store-sign-medium', { prezzo: '260' })],
    ['un prezzo cambiato nel file', set('arredi', '135', { dati: swap('prezzo-piano=10000', 'prezzo-piano=12000') })],
  ],
  'CATALOGO.md non ha buchi': [
    ['numerazione con un buco', inPage('**CA-20 · ', '**CA-43 · ')],
    ['collegamento rotto', inPage('(tecnica/modelli.md)', '(tecnica/modello.md)')],
    ['colonna della struttura non spiegata', inPage('| `misura`, `largo`, `profondo` |', '| misura |')],
    ['colonna non spiegata', inPage('| `mansioni` |', '| mansioni |')],
    ['colonna dei materiali non spiegata', inPage('`pezzi_collo`, `costo`, `nodo`', 'pezzi_collo, `costo`, `nodo`')],
    ['parola non spiegata', inPage('| `impulso` |', '| impulso |')],
  ],
  'Le pagine della guida': [
    ['pagina della guida sbagliata', inPage('| 74 | CA-15, CA-40 |', '| 74 | CA-15, CA-39 |')],
  ],
}
