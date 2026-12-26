/** Dove arrivano gli errori di questo processo (docs/TECNICA.md, 8). Qui si leggono nella console; che cosa farne alla pagina lo dice `state`. */
export function report(error: unknown): void { console.error(error) }
