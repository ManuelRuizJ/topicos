const BASE = import.meta.env.VITE_API_URL ?? "/api"
const CLAVE_TOKEN = "solven_pro_token"

export const token = {
  get: () => localStorage.getItem(CLAVE_TOKEN),
  set: (t) => localStorage.setItem(CLAVE_TOKEN, t),
  clear: () => localStorage.removeItem(CLAVE_TOKEN),
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

let alExpirar = () => {}
export const onSesionExpirada = (fn) => {
  alExpirar = fn
}

function mensajeDeError(cuerpo, status) {
  const detalle = cuerpo?.detail
  if (typeof detalle === "string") return detalle
  if (Array.isArray(detalle) && detalle.length) {
    const d = detalle[0]
    const campo = d.loc?.slice(-1)[0]
    return campo ? `${campo}: ${d.msg}` : d.msg
  }
  return status >= 500 ? "El servidor tuvo un problema. Intenta de nuevo." : "No se pudo completar la acción"
}

function qs(params = {}) {
  const limpio = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  return limpio.length ? "?" + new URLSearchParams(limpio).toString() : ""
}

export async function request(path, { method = "GET", body, params, form, raw } = {}) {
  const headers = {}
  const t = token.get()
  if (t) headers.Authorization = `Bearer ${t}`
  let payload
  if (form instanceof FormData) payload = form
  else if (form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded"
    payload = new URLSearchParams(form)
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json"
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(BASE + path + qs(params), { method, headers, body: payload })
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor")
  }

  if (res.status === 401 && t) {
    token.clear()
    alExpirar()
  }
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => null)
    throw new ApiError(res.status, mensajeDeError(cuerpo, res.status))
  }
  if (raw) return res
  if (res.status === 204) return null
  return res.json()
}

export const api = {
  // auth
  login: (correo, contrasena) => request("/auth/login", { method: "POST", form: { username: correo, password: contrasena } }),
  registrar: (datos) => request("/auth/register", { method: "POST", body: datos }),
  yo: () => request("/auth/me"),
  editarPerfil: (datos) => request("/auth/me", { method: "PATCH", body: datos }),
  cambiarContrasena: (datos) => request("/auth/me/password", { method: "POST", body: datos }),
  exportarTodo: () => request("/auth/me/export"),
  eliminarCuenta: (contrasena) => request("/auth/me", { method: "DELETE", body: { contrasena } }),
  refrescar: () => request("/auth/refresh", { method: "POST" }),

  // categorías
  categorias: () => request("/categories"),
  crearCategoria: (d) => request("/categories", { method: "POST", body: d }),
  editarCategoria: (id, d) => request(`/categories/${id}`, { method: "PATCH", body: d }),
  eliminarCategoria: (id) => request(`/categories/${id}`, { method: "DELETE" }),
  statsCategoria: (id) => request(`/categories/${id}/stats`),

  // movimientos
  movimientos: (params) => request("/transactions", { params }),
  crearMovimiento: (d) => request("/transactions", { method: "POST", body: d }),
  editarMovimiento: (id, d) => request(`/transactions/${id}`, { method: "PATCH", body: d }),
  eliminarMovimiento: (id) => request(`/transactions/${id}`, { method: "DELETE" }),
  duplicarMovimiento: (id) => request(`/transactions/${id}/duplicate`, { method: "POST" }),
  saldar: (id) => request(`/transactions/${id}/settle`, { method: "PATCH" }),
  reabrir: (id) => request(`/transactions/${id}/unsettle`, { method: "PATCH" }),
  interpretar: (texto) => request("/transactions/parse", { method: "POST", body: { texto } }),
  capturaRapida: (texto) => request("/transactions/quick", { method: "POST", body: { texto } }),
  eliminarVarios: (ids) => request("/transactions/bulk-delete", { method: "POST", body: { ids } }),
  categorizarVarios: (ids, categoria_id) =>
    request("/transactions/bulk-categorize", { method: "POST", body: { ids }, params: { categoria_id } }),
  importarCsv: (archivo) => {
    const form = new FormData()
    form.append("archivo", archivo)
    return request("/transactions/import", { method: "POST", form })
  },
  exportarCsv: (month) => request("/transactions/export", { params: { month }, raw: true }),

  // deudas
  deudas: () => request("/debts"),
  historialDeudas: () => request("/debts/history"),
  resumenDeudas: () => request("/debts/summary"),
  saldarPersona: (contraparte, direccion_deuda) =>
    request("/debts/settle-person", { method: "POST", body: { contraparte, direccion_deuda } }),

  // presupuestos
  presupuestos: (month) => request("/budgets", { params: { month } }),
  crearPresupuesto: (d) => request("/budgets", { method: "POST", body: d }),
  editarPresupuesto: (id, limite) => request(`/budgets/${id}`, { method: "PATCH", body: { limite } }),
  eliminarPresupuesto: (id) => request(`/budgets/${id}`, { method: "DELETE" }),
  copiarPresupuestos: (desde, hacia) => request("/budgets/copy", { method: "POST", body: { desde, hacia } }),
  sugerirPresupuestos: (month) => request("/budgets/suggest", { params: { month } }),

  // metas
  metas: () => request("/goals"),
  crearMeta: (d) => request("/goals", { method: "POST", body: d }),
  editarMeta: (id, d) => request(`/goals/${id}`, { method: "PATCH", body: d }),
  eliminarMeta: (id) => request(`/goals/${id}`, { method: "DELETE" }),
  aportaciones: (id) => request(`/goals/${id}/contributions`),
  aportar: (id, d) => request(`/goals/${id}/contributions`, { method: "POST", body: d }),
  eliminarAportacion: (id, aid) => request(`/goals/${id}/contributions/${aid}`, { method: "DELETE" }),

  // recurrentes
  recurrentes: (month) => request("/recurring", { params: { month } }),
  crearRecurrente: (d) => request("/recurring", { method: "POST", body: d }),
  editarRecurrente: (id, d) => request(`/recurring/${id}`, { method: "PATCH", body: d }),
  eliminarRecurrente: (id) => request(`/recurring/${id}`, { method: "DELETE" }),
  aplicarRecurrente: (id, month) => request(`/recurring/${id}/apply`, { method: "POST", params: { month } }),
  aplicarVencidos: () => request("/recurring/apply-due", { method: "POST" }),

  // analítica
  dashboard: (month) => request("/dashboard", { params: { month } }),
  metricas: (month) => request("/metrics", { params: { month } }),
  tendencia: (month, months = 6) => request("/analytics/trend", { params: { month, months } }),
  diario: (month) => request("/analytics/daily", { params: { month } }),
  comparativa: (month) => request("/analytics/compare", { params: { month } }),
  pronostico: (month) => request("/analytics/forecast", { params: { month } }),
  salud: (month) => request("/analytics/health-score", { params: { month } }),
  top: (month) => request("/analytics/top", { params: { month } }),
  diasSemana: (months = 3) => request("/analytics/weekdays", { params: { months } }),
  alertas: (month) => request("/analytics/alerts", { params: { month } }),

  // IA
  consejos: (month, regenerar = false) => request("/insights", { params: { month, regenerar: regenerar || undefined } }),
  historialConsejos: () => request("/insights/history"),
  chat: (pregunta, historial) => request("/insights/chat", { method: "POST", body: { pregunta, historial } }),

  // demo
  cargarDemo: () => request("/demo/seed", { method: "POST" }),
}
