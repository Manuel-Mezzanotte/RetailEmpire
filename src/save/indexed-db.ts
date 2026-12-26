// La memoria vera del browser: IndexedDB, con le righe da una parte e ciò che pesa dall'altra (docs/tecnica/salvataggi.md, 5).
import type { Uuid } from '../shared/saves'
import type { CopyFile, Row } from './rows'
import type { Disk, Last } from './shelf'

const NAME = 'retail-empire'
const VERSION = 1

export class IndexedDisk implements Disk {
  private opening: Promise<IDBDatabase> | null = null

  /** Una transazione sola: o si scrive tutto, o niente. Si legge e si scrive nelle chiamate del browser, che la tengono aperta. */
  edit: Disk['edit'] = (player, edit) => this.write(['copies', 'files'], (stores, stop) => {
    const [copies, files] = stores, reading: IDBRequest<Row[]> = copies.index('player').getAll(player)
    reading.onsuccess = () => {
      try {
        const { put, files: heavy, remove } = edit(reading.result)
        for (const save of remove) for (const store of stores) store.delete(save)
        for (const row of put) copies.put(row)
        for (const file of heavy) files.put(file)
      } catch (error) {
        stop(error)
      }
    }
  })

  file: Disk['file'] = async (save) => {
    const reading: IDBRequest<CopyFile | undefined> = (await this.open()).transaction('files').objectStore('files').get(save)
    return new Promise((resolve, reject) => {
      reading.onsuccess = () => resolve(reading.result ?? null)
      reading.onerror = () => reject(reading.error ?? new Error('il browser non legge una copia'))
    })
  }

  setLast: Disk['setLast'] = (last: Last, open: ReadonlySet<Uuid>) => this.write(['last'], ([store]) => {
    const reading = store.getAllKeys()
    reading.onsuccess = () => {
      for (const window of reading.result) if (!open.has(String(window))) store.delete(window)
      store.put(last)
    }
  })

  /** `strict`: si aspetta che il disco abbia scritto davvero. Una copia nasce ogni due minuti, e serve proprio se si spegne il computer. */
  private async write(names: string[], work: (stores: IDBObjectStore[], stop: (error: unknown) => void) => void): Promise<void> {
    const transaction = (await this.open()).transaction(names, 'readwrite', { durability: 'strict' })
    let why: unknown = null
    const stop = (error: unknown): void => {
      why = error
      transaction.abort()
    }
    work(names.map((name) => transaction.objectStore(name)), stop)
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(why ?? transaction.error ?? new Error('il browser non ha scritto'))
    })
  }

  private open(): Promise<IDBDatabase> {
    const forget = (): void => { this.opening = null }
    this.opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const asking = indexedDB.open(NAME, VERSION)
      asking.onupgradeneeded = () => {
        asking.result.createObjectStore('copies', { keyPath: 'save' }).createIndex('player', 'player')
        asking.result.createObjectStore('files', { keyPath: 'save' })
        asking.result.createObjectStore('last', { keyPath: 'window' })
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
