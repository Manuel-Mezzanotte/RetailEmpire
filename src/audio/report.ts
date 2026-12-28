/** Dove arrivano gli errori dei suoni (docs/TECNICA.md, 8). Un suono che non parte non ferma il gioco: chi gioca non perde niente (AS-118). */
export function report(error: unknown): void { console.error(error) }
