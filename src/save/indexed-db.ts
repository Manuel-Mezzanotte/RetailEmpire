// La memoria vera del browser: IndexedDB, con le righe da una parte e ciò che pesa dall'altra (docs/tecnica/salvataggi.md, 5).
import type { Uuid } from '../shared/saves'
import { entered, type CopyFile, type Row, type Visit } from './rows'
import type { Disk, Last } from './shelf'

const NAME = 'retail-empire'
/** 2: gli account con l'ultima volta che sono entrati. */
const VERSION = 2

export class IndexedDisk implements Disk {
  private opening: Promise<IDBDatabase> | null = null

  /** Una transazione sola: o si scrive tutto, o niente. Si legge e si scrive nelle chiamate del browser, che la tengono aperta. */
  edit: Disk['edit'] = async (player, edit) => {
    const transaction = writing(await this.open(), ['copies', 'files']), [copies, files] = [transaction.objectStore('copies'), transaction.objectStore('files')]
    const reading: IDBRequest<Row[]> = copies.index('player').getAll(player)
    const edited = new Promise<void>((resolve, reject) => {
      reading.onsuccess = () => {
        try {
          const { put, files: heavy, remove } = edit(reading.result)
          for (const save of remove) for (const store of [copies, files]) store.delete(save)
          for (const row of put) copies.put(row)
          for (const file of heavy) files.put(file)
          resolve()
        } catch (error) {
          reject(error)
          transaction.abort()
        }
      }
    })
    await Promise.all([edited, written(transaction)])
  }

  file: Disk['file'] = async (save) => {
    const reading: IDBRequest<CopyFile | undefined> = (await this.open()).transaction('files').objectStore('files').get(save)
    return new Promise((resolve, reject) => {
      reading.onsuccess = () => resolve(reading.result ?? null)
      reading.onerror = () => reject(reading.error ?? new Error('il browser non legge una copia'))
    })
  }

  setLast: Disk['setLast'] = async (last: Last, open: ReadonlySet<Uuid>) => {
    const transaction = writing(await this.open(), ['last']), store = transaction.objectStore('last'), reading = store.getAllKeys()
    reading.onsuccess = () => {
      for (const window of reading.result) if (!open.has(String(window))) store.delete(window)
      store.put(last)
    }
    await written(transaction)
  }

  enter: Disk['enter'] = async (player, now, open) => {
    const transaction = writing(await this.open(), ['visits', 'copies', 'files'])
    const [seen, copies, files] = (['visits', 'copies', 'files'] as const).map((name) => transaction.objectStore(name))
    const visited: IDBRequest<Visit[]> = seen.getAll(), reading: IDBRequest<Row[]> = copies.getAll()
    // le richieste finiscono in ordine: quando è pronta la seconda lo è anche la prima
    reading.onsuccess = () => {
      const { visits, gone } = entered(player, now, visited.result, reading.result, open)
      for (const visit of visits) seen.put(visit)
      for (const old of gone) seen.delete(old)
      for (const row of reading.result) if (gone.includes(row.player)) for (const store of [copies, files]) store.delete(row.save)
    }
    await written(transaction)
  }

  wipe: Disk['wipe'] = async (player) => {
    const transaction = writing(await this.open(), ['visits', 'copies', 'files', 'last'])
    const [seen, copies, files, lasts] = (['visits', 'copies', 'files', 'last'] as const).map((name) => transaction.objectStore(name))
    seen.delete(player)
    const reading = copies.index('player').getAllKeys(player), kept: IDBRequest<Last[]> = lasts.getAll()
    reading.onsuccess = () => { for (const save of reading.result) for (const store of [copies, files]) store.delete(save) }
    kept.onsuccess = () => { for (const last of kept.result) if (last.player === player) lasts.delete(last.window) }
    await written(transaction)
  }

  private open(): Promise<IDBDatabase> {
    const forget = (): void => { this.opening = null }
    this.opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const asking = indexedDB.open(NAME, VERSION)
      // ciò che c'era in una versione di prima resta com'è: si aggiunge solo ciò che manca
      asking.onupgradeneeded = ({ oldVersion }) => {
        if (oldVersion < 1) {
          asking.result.createObjectStore('copies', { keyPath: 'save' }).createIndex('player', 'player')
          asking.result.createObjectStore('files', { keyPath: 'save' })
          asking.result.createObjectStore('last', { keyPath: 'window' })
        }
        if (oldVersion < 2) asking.result.createObjectStore('visits', { keyPath: 'player' })
      }
      asking.onsuccess = () => {
        const db = asking.result
        // il browser l'ha chiusa, o una versione nuova del gioco la vuole cambiare: alla prossima richiesta si riapre
        db.onclose = forget
        db.onversionchange = () => {
          forget()
          db.close()
        }
        resolve(db)
      }
      asking.onerror = () => {
        forget()
        reject(asking.error ?? new Error('il browser non apre la sua memoria'))
      }
    })
    return this.opening
  }
}

/** `strict`: si aspetta che il disco abbia scritto davvero. Una copia nasce ogni due minuti, e serve proprio se si spegne il computer. */
const writing = (db: IDBDatabase, names: string[]): IDBTransaction => db.transaction(names, 'readwrite', { durability: 'strict' })
/** Quando ciò che si è chiesto è scritto. */
const written = (transaction: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
  transaction.oncomplete = () => resolve()
  transaction.onabort = () => reject(transaction.error ?? new Error('il browser non ha scritto'))
})
