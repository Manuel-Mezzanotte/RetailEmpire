import type { ReactNode } from 'react'

/**
 * La barra della posa e quella dei muri (SC-40, SC-44): un vassoio basso, in mezzo in fondo. I tre pulsanti del tablet stanno sciolti, senza
 * vassoio. Si vede dopo 50 ms: prima arriva quanto costa, e la barra compare già larga com'è e con i tasti al loro posto.
 */
export function BottomBar({ children }: { readonly children: ReactNode }) {
  return <div className="tray mb-3.5 flex min-h-bar-bottom max-w-full items-center gap-2 rounded-[20px] px-2 pt-1.5 pb-2.5 transition-opacity delay-50 duration-100 starting:opacity-0 shadow-[0_5px_0_var(--color-tray-edge),0_14px_22px_-8px_rgb(20_40_70/45%)]">{children}</div>
}
