import { useEffect, useRef, useState } from "react"

export function useNumeroAnimado(valor, duracion = 700) {
  const [mostrado, setMostrado] = useState(valor)
  const desde = useRef(valor)
  useEffect(() => {
    const inicio = performance.now()
    const origen = desde.current
    let frame
    const paso = (t) => {
      const p = Math.min(1, (t - inicio) / duracion)
      const e = 1 - Math.pow(1 - p, 3)
      setMostrado(origen + (valor - origen) * e)
      if (p < 1) frame = requestAnimationFrame(paso)
      else desde.current = valor
    }
    frame = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(frame)
  }, [valor, duracion])
  return mostrado
}
