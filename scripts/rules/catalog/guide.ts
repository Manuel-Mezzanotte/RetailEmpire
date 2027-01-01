// Ciò che la guida elenca e il catalogo deve ripetere: arredi, categorie, reparti, albero (docs/guida/guida.txt). Si legge ogni volta da
// lì, senza ricopiarlo a mano: così un nome sbagliato nel catalogo non trova un nome sbagliato uguale.

export interface Category { readonly name: string; readonly count: number; readonly from: number; readonly to: number }
export interface GuideDepartment { readonly name: string; readonly stage: string; readonly products: readonly string[] }
/** Un nodo: il ramo in maiuscolo, la riga e il posto contati da 1, i costi scritti come nel catalogo (`1+2+3`). */
export interface GuideNode { readonly branch: string; readonly row: number; readonly place: number; readonly name: string; readonly costs: string }

export interface Guide {
  /** Il nome di ogni arredo, dal suo codice (pag. 29-34). */
  readonly furniture: ReadonlyMap<string, string>
  /** Le quindici categorie, con il primo e l'ultimo codice (pag. 22). */
  readonly categories: readonly Category[]
  /** I reparti con i loro dieci prodotti (pag. 35 e 36). */
  readonly departments: readonly GuideDepartment[]
  /** L'albero, un ramo dopo l'altro (pag. 84-88). */
  readonly tree: readonly GuideNode[]
}

export function readGuide(text: string): Guide {
  const pages = new Map([...text.matchAll(/=== p(\d+)\n([\s\S]*?)(?=\n=== p|$)/g)].map(([, page, body]) => [Number(page), body]))
  const page = (number: number): string => {
    const found = pages.get(number)
    if (found === undefined) throw new Error(`nella guida non trovo pagina ${number}`)
    return found
  }
  return { furniture: furnitureIn([29, 30, 31, 32, 33, 34].map(page)), categories: categoriesIn(page(22)), departments: departmentsIn([35, 36].map(page)), tree: treeIn([84, 85, 86, 87, 88].map(page)) }
}

function furnitureIn(pages: readonly string[]): Map<string, string> {
  const names = new Map<string, string>()
  for (const page of pages) for (const [, code, text] of page.matchAll(/(?<=\n|\| |^)(\d{3}) ([^\d|\n][^|\n]*)/g)) {
    const name = text.trim()
    if (name.startsWith('MODELLI') || name.startsWith('-')) continue
    if (names.has(code)) throw new Error(`nella guida il codice ${code} c'è due volte`)
    names.set(code, name)
  }
  return names
}

function categoriesIn(page: string): Category[] {
  return page.split('\n').flatMap((line) => {
    const found = /^(.+?)\s+\| (\d+)\s+\| (\d{3}) - (\d{3})/.exec(line)
    return found ? [{ name: found[1].trim(), count: Number(found[2]), from: Number(found[3]), to: Number(found[4]) }] : []
  })
}

/** Ogni reparto sta su tre righe: il nome con i primi prodotti, la tappa, l'arredo con gli altri prodotti. */
function departmentsIn(pages: readonly string[]): GuideDepartment[] {
  const departments: GuideDepartment[] = []
  for (const page of pages) {
    let open: { name: string; text: string; stage: string } | null = null
    for (const line of page.split('\n')) {
      if (/^\d$/.test(line.trim()) && open) open.stage = line.trim()
      if (!line.includes(' | ') || line.startsWith('FASE') || line.startsWith('Le fasi')) continue
      const [left, right] = [line.slice(0, line.indexOf('|')).trim(), line.slice(line.indexOf('|') + 1).trim()]
      if (/^\d$/.test(left)) continue
      if (!open) open = { name: left, text: right, stage: '' }
      else {
        const products = `${open.text} ${right}`.split(',').map((product) => product.trim().replace(/\.+$/, ''))
        departments.push({ name: open.name, stage: open.stage, products })
        open = null
      }
    }
  }
  return departments
}

/** Un ramo ha il suo titolo; poi una riga con quattro nomi e, sotto, una con i loro quattro costi. */
function treeIn(pages: readonly string[]): GuideNode[] {
  const nodes: GuideNode[] = []
  let branch: string | null = null, row = 0
  for (const page of pages) {
    let names: string[] = []
    for (const line of page.split('\n')) {
      const title = /^\d\d\s+\|\s+(.+?)\s+\|\s+12 NODI/.exec(line)
      if (title) {
        branch = title[1].trim()
        row = 0
        continue
      }
      const cells = line.split('|')
      if (cells.length === 4 && branch !== null && /^[\d +PS|]+$/.test(line)) {
        row++
        for (const [i, name] of names.entries()) nodes.push({ branch, row, place: i + 1, name: name.trim(), costs: (cells[i].match(/\d+/g) ?? []).join('+') })
      } else if (cells.length === 4) names = cells
      if (/^(PRIMA|DUE USCITE|IL DIRETTORE|COLLEGAMENTI|COSA MIGLIORA)/.test(line)) branch = null
    }
  }
  return nodes
}
