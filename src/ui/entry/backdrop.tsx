/**
 * Un negozio vero, fotografato dal gioco: sta dietro tutto ciò che viene prima di giocare (SC-21). A sinistra è solo prato, e lì vanno il nome e
 * i pulsanti. `soft` è la stessa foto già sfocata, per le pagine che la coprono quasi tutta. Le rifà `npm run entry:photo`.
 */
export function Backdrop({ soft = false }: { readonly soft?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- è già della misura giusta, e il gioco non usa le immagini ridimensionate da Next
    <img src={soft ? '/entry/shop-soft.webp' : '/entry/shop.webp'} alt="" fetchPriority="high" className="absolute inset-0 -z-10 size-full bg-[#a4b97e] object-cover object-left" />
  )
}
