// Che cosa arriva davvero alle casse, per le prove dei suoni nel browser: si mette nella pagina prima che parta.
/** Quanti motori dei suoni ci sono, e un orecchio su ciò che va alle casse. È un testo perché `tsx` cambia le funzioni, e nella pagina non girano. */
export const EAR = `(() => {
  const connect = AudioNode.prototype.connect
  window.ears = []
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      const ear = new AnalyserNode(this.context, { fftSize: 32768 })
      connect.call(this, ear)
      window.ears.push(ear)
    }
    return connect.call(this, to, ...rest)
  }
  window.loudest = () => Math.max(0, ...window.ears.map((ear) => {
    const now = new Float32Array(ear.fftSize)
    ear.getFloatTimeDomainData(now)
    return now.reduce((most, x) => Math.max(most, Math.abs(x)), 0)
  }))
})()`
