import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { notifications } from "@mantine/notifications"
import { api } from "../lib/api"
import { useMes } from "../context/app"

// Todo lo que depende de movimientos se invalida junto
const DATOS_FINANCIEROS = [
  "dashboard", "movimientos", "metricas", "tendencia", "diario", "comparativa", "pronostico",
  "salud", "top", "dias", "alertas", "deudas", "presupuestos", "recurrentes", "metas", "consejos",
]

export function useInvalidar() {
  const qc = useQueryClient()
  return (claves = DATOS_FINANCIEROS) => claves.forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
}

export function useAccion(fn, { exito, invalidar, onSuccess } = {}) {
  const invalidarTodo = useInvalidar()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      invalidarTodo(invalidar)
      if (exito) {
        notifications.show({
          message: typeof exito === "function" ? exito(data, vars) : exito,
          color: "teal",
          autoClose: 2500,
        })
      }
      onSuccess?.(data, vars)
    },
    onError: (e) => notifications.show({ title: "Algo salió mal", message: e.message, color: "red" }),
  })
}

const conMes = (clave, fn, extra = {}) =>
  function useConMes(opciones = {}) {
    const { mes } = useMes()
    return useQuery({ queryKey: [clave, mes], queryFn: () => fn(mes), ...extra, ...opciones })
  }

export const useDashboard = conMes("dashboard", api.dashboard)
export const useMetricas = conMes("metricas", api.metricas)
export const useDiario = conMes("diario", api.diario)
export const useComparativa = conMes("comparativa", api.comparativa)
export const usePronostico = conMes("pronostico", api.pronostico)
export const useSalud = conMes("salud", api.salud)
export const useTop = conMes("top", api.top)
export const useAlertas = conMes("alertas", api.alertas)
export const usePresupuestos = conMes("presupuestos", api.presupuestos)
export const useSugerencias = conMes("sugerencias", api.sugerirPresupuestos)
export const useRecurrentes = conMes("recurrentes", api.recurrentes)

export function useTendencia(meses = 6) {
  const { mes } = useMes()
  return useQuery({ queryKey: ["tendencia", mes, meses], queryFn: () => api.tendencia(mes, meses) })
}

export function useConsejos() {
  const { mes } = useMes()
  return useQuery({ queryKey: ["consejos", mes], queryFn: () => api.consejos(mes), staleTime: Infinity })
}

export const useDiasSemana = () => useQuery({ queryKey: ["dias"], queryFn: () => api.diasSemana(3) })
export const useCategorias = () => useQuery({ queryKey: ["categorias"], queryFn: api.categorias, staleTime: 60_000 })
export const useDeudas = () => useQuery({ queryKey: ["deudas", "lista"], queryFn: api.deudas })
export const useResumenDeudas = () => useQuery({ queryKey: ["deudas", "resumen"], queryFn: api.resumenDeudas })
export const useHistorialDeudas = () => useQuery({ queryKey: ["deudas", "historial"], queryFn: api.historialDeudas })
export const useMetas = () => useQuery({ queryKey: ["metas"], queryFn: api.metas })
export const useAportaciones = (id) =>
  useQuery({ queryKey: ["metas", "aportaciones", id], queryFn: () => api.aportaciones(id), enabled: Boolean(id) })
export const useHistorialConsejos = () => useQuery({ queryKey: ["consejos", "historial"], queryFn: api.historialConsejos })

export function useMovimientos(filtros) {
  return useQuery({
    queryKey: ["movimientos", filtros],
    queryFn: () => api.movimientos(filtros),
    placeholderData: (prev) => prev,
  })
}

export function useCategoriasPorId() {
  const { data = [] } = useCategorias()
  return Object.fromEntries(data.map((c) => [c.id, c]))
}
