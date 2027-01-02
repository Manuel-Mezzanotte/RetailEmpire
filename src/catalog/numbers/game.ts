// I numeri del capitolo 1, «La partita».
import { lot, type Cents, type Place } from '../../shared/basics'
import type { Phase } from '../../shared/catalog'
import type { Opening } from '../../shared/commands'
import { hours, minutes } from './time'

/**
 * La fase costruita fin qui: il catalogo ha le voci di tutte, e nelle fasi 1 e 2 si compra ciò che è già costruito.
 * Lo cambia il direttore, all'inizio di ogni fase.
 */
export const BUILT_PHASE: Phase = 1                                     // SV-21

/** Fra quanti simboli si sceglie il logo, e fra quanti avatar: si contano da 0 (formati.md, 1). */
export const SYMBOLS = 12                                               // PA-20
export const AVATARS = 2                                                // PA-23
/** L'edizione del guardaroba con cui nasce chi nasce adesso. */
export const WARDROBE = 2                                               // AS-82
export const START_BALANCE: Cents = 150_000                             // PA-27: 1.500 €
export const START_TIME = hours(7)                                      // PA-28: le 07:00 del giorno 1
export const START_PLACE: Place = { ...lot(7, 8), facing: 0 }           // PA-28: in mezzo alla sala, lontano dalla porta e dalla strada fino agli scaffali, verso nord
/** Quanto ci mette il proprietario a fare una casella. */
export const WALK_CELL = minutes(1 / 2.5)                               // PA-37: 2,5 caselle al minuto
/** Quanti lavori aspettano al massimo nella lista del proprietario, oltre a quello in corso. */
export const TASKS_WAITING = 10                                         // PA-128
/** Il giorno 1 è lunedì, e lunedì è il primo della settimana. */
export const WEEK_DAYS = 7                                              // PA-49
/** Al giorno, le fasce in cui il negozio è aperto. */
export const MOST_OPENINGS = 3                                          // PA-58
/** Ogni quanti minuti una fascia può cominciare o finire: all'ora o alla mezz'ora. */
export const HOURS_EVERY = 30                                           // PA-58
/** L'orario che propone una partita nuova, uguale tutti i giorni: in minuti dalle 00:00. */
export const FIRST_HOURS: Opening = { from: 480, to: 1_200 }            // PA-59: dalle 08:00 alle 20:00
/** Quanti minuti prima dell'apertura si può arrivare con un salto. */
export const SKIPS = [0, 30, 60, 180] as const                          // PA-78
export const SEASON_DAYS = 14                                           // PA-51
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const   // PA-51: la prima comincia il giorno 1
export const YEAR_DAYS = SEASON_DAYS * SEASONS.length                   // PA-51: 56
