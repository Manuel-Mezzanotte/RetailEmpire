/** Dove arrivano gli errori di questo processo (docs/TECNICA.md, 8). Qui si leggono nella console; alla pagina lo dice `stopped`. */
export function report(error: unknown): void { console.error(error) }
