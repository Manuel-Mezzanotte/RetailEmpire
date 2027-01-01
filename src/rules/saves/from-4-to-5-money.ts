// Dal formato 4 al 5, la parte dell'avviso «Il conto di sabato è pronto» (decisione 95). Prima diceva l'utile di quel giorno, `profit`; adesso i
// suoi soldi, `money`, cioè di quanto era cambiato il saldo: si rileggono nel conto di quel giorno, che resta per sempre (SO-77).
import type { Plain } from './plain'

const rowsOf = (list: unknown): readonly Plain[] => list as readonly Plain[]

export const withMoneyOfTheDay = (old: Plain): Plain => {
  const days = rowsOf((old.money as Plain).days)
  const moneyOn = (day: unknown): number => rowsOf(days.find((one) => one.day === day)?.kinds ?? []).reduce((sum, { amount }) => sum + (amount as number), 0)
  return {
    ...old,
    notices: rowsOf(old.notices).map((notice) => {
      if (notice.code !== 'day.closed') return notice
      const { day } = notice.data as Plain
      return { ...notice, data: { day, money: moneyOn(day) } }
    }),
  }
}
