import dayjs from "dayjs"
import "dayjs/locale/es"
import relativeTime from "dayjs/plugin/relativeTime"

dayjs.extend(relativeTime)
dayjs.locale("es")

const moneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" })
const monedaCorta = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  notation: "compact",
  maximumFractionDigits: 1,
})

export const dinero = (n) => moneda.format(Number(n) || 0)
export const dineroCorto = (n) => (Math.abs(n) >= 10000 ? monedaCorta.format(n) : dinero(n).replace(/\.00$/, ""))
export const porcentaje = (n, dec = 0) => `${Number(n || 0).toFixed(dec)}%`

export const mesActual = () => dayjs().format("YYYY-MM")
export const moverMes = (mes, delta) => dayjs(mes + "-01").add(delta, "month").format("YYYY-MM")
export const nombreMes = (mes, corto = false) => {
  const d = dayjs(mes + "-01")
  const texto = d.format(corto ? "MMM YY" : "MMMM YYYY")
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export const fechaCorta = (f) => dayjs(f).format("D MMM")
export const fechaLarga = (f) => {
  const d = dayjs(f)
  const hoy = dayjs().startOf("day")
  if (d.isSame(hoy, "day")) return "Hoy"
  if (d.isSame(hoy.subtract(1, "day"), "day")) return "Ayer"
  return d.format(d.year() === hoy.year() ? "ddd D [de] MMM" : "D MMM YYYY")
}
export const haceCuanto = (f) => dayjs(f).fromNow()
export const hoyISO = () => dayjs().format("YYYY-MM-DD")

export const saludo = () => {
  const h = new Date().getHours()
  if (h < 12) return "Buenos días"
  if (h < 19) return "Buenas tardes"
  return "Buenas noches"
}

export const COLORES_TIPO = { ingreso: "#34d399", gasto: "#fb7185", deuda: "#fbbf24" }
export const ETIQUETA_TIPO = { ingreso: "Ingreso", gasto: "Gasto", deuda: "Deuda" }

export { dayjs }
