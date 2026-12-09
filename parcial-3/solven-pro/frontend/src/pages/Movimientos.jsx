import { useMemo, useState } from "react"
import { useOutletContext } from "react-router-dom"
import {
  ActionIcon, Affix, Badge, Box, Button, Checkbox, FileButton, Group, Menu, Pagination, Paper, SegmentedControl,
  Select, Skeleton, Stack, Switch, Text, TextInput, Tooltip, Transition,
} from "@mantine/core"
import { useDebouncedValue } from "@mantine/hooks"
import { modals } from "@mantine/modals"
import { notifications } from "@mantine/notifications"
import {
  ArrowLeftRight, CheckCheck, Copy, Download, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Tags, Trash2, Upload, X,
} from "lucide-react"
import { useMes } from "../context/app"
import { useAccion, useCategorias, useCategoriasPorId, useMovimientos } from "../hooks/data"
import { api } from "../lib/api"
import { COLORES_TIPO, dinero, fechaLarga, nombreMes } from "../lib/format"
import { Icono } from "../lib/icons"
import TransactionModal from "../components/TransactionModal"
import { CategoriaChip, IconoCategoria, PageHeader, Seccion, Vacio } from "../components/ui"

const TAM = 25

function FilaMovimiento({ m, categoria, seleccionado, onSeleccionar, onEditar }) {
  const acciones = useAccion
  const eliminar = acciones((id) => api.eliminarMovimiento(id), { exito: "Movimiento eliminado" })
  const duplicar = acciones((id) => api.duplicarMovimiento(id), { exito: "Duplicado con fecha de hoy" })
  const saldar = acciones((id) => api.saldar(id), { exito: "Deuda saldada" })
  const reabrir = acciones((id) => api.reabrir(id), { exito: "Deuda reabierta" })
  const signo = m.tipo === "ingreso" ? "+" : m.tipo === "gasto" ? "−" : ""

  const confirmarEliminar = () =>
    modals.openConfirmModal({
      title: "¿Eliminar movimiento?",
      children: <Text size="sm">«{m.descripcion}» por {dinero(m.monto)}. Esta acción no se puede deshacer.</Text>,
      labels: { confirm: "Eliminar", cancel: "Cancelar" },
      confirmProps: { color: "red" },
      onConfirm: () => eliminar.mutate(m.id),
    })

  return (
    <Group
      wrap="nowrap"
      gap="md"
      px="md"
      py={10}
      className="row-hover"
      style={{ borderRadius: 12, background: seleccionado ? "rgba(34,211,238,.07)" : undefined }}
    >
      <Checkbox checked={seleccionado} onChange={() => onSeleccionar(m.id)} size="sm" radius="sm" aria-label="Seleccionar" />
      <IconoCategoria categoria={categoria} tipo={m.tipo} />
      <Box style={{ flex: 1, minWidth: 0 }} onClick={() => onEditar(m)} className="cursor">
        <Text size="sm" fw={500} truncate style={{ cursor: "pointer" }}>
          {m.descripcion}
        </Text>
        <Group gap={6} mt={3} wrap="nowrap">
          {m.tipo === "deuda" ? (
            <Badge size="sm" variant="light" color={m.saldada ? "gray" : "yellow"} styles={{ root: { textTransform: "none" } }}>
              {m.direccion_deuda === "me_deben" ? `${m.contraparte ?? "Alguien"} te debe` : `Le debes a ${m.contraparte ?? "alguien"}`}
              {m.saldada && " · saldada"}
            </Badge>
          ) : (
            <CategoriaChip categoria={categoria} />
          )}
          {m.recurrente_id && (
            <Tooltip label="Generado por un recurrente">
              <Badge size="sm" variant="outline" color="gray" leftSection={<RotateCcw size={10} />} styles={{ root: { textTransform: "none" } }}>
                Fijo
              </Badge>
            </Tooltip>
          )}
          {m.texto_original && (
            <Tooltip label={`«${m.texto_original}»`}>
              <Badge size="sm" variant="outline" color="violet" styles={{ root: { textTransform: "none" } }}>
                IA
              </Badge>
            </Tooltip>
          )}
        </Group>
      </Box>
      <Text size="sm" c="dimmed" w={110} visibleFrom="sm" ta="right">
        {fechaLarga(m.fecha)}
      </Text>
      <Text
        fw={700}
        c={COLORES_TIPO[m.tipo]}
        className="num"
        w={120}
        ta="right"
        style={{ textDecoration: m.saldada ? "line-through" : "none", opacity: m.saldada ? 0.5 : 1 }}
      >
        {signo}
        {dinero(m.monto)}
      </Text>
      <Menu position="bottom-end" shadow="lg" width={190}>
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" aria-label="Acciones">
            <MoreHorizontal size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<Pencil size={14} />} onClick={() => onEditar(m)}>
            Editar
          </Menu.Item>
          <Menu.Item leftSection={<Copy size={14} />} onClick={() => duplicar.mutate(m.id)}>
            Duplicar hoy
          </Menu.Item>
          {m.tipo === "deuda" &&
            (m.saldada ? (
              <Menu.Item leftSection={<RotateCcw size={14} />} onClick={() => reabrir.mutate(m.id)}>
                Reabrir deuda
              </Menu.Item>
            ) : (
              <Menu.Item leftSection={<CheckCheck size={14} />} color="teal" onClick={() => saldar.mutate(m.id)}>
                Marcar saldada
              </Menu.Item>
            ))}
          <Menu.Divider />
          <Menu.Item leftSection={<Trash2 size={14} />} color="red" onClick={confirmarEliminar}>
            Eliminar
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  )
}

export default function Movimientos() {
  const { mes } = useMes()
  const { nuevoMovimiento } = useOutletContext()
  const porId = useCategoriasPorId()
  const { data: categorias = [] } = useCategorias()

  const [busqueda, setBusqueda] = useState("")
  const [q] = useDebouncedValue(busqueda, 300)
  const [tipo, setTipo] = useState("todos")
  const [categoria, setCategoria] = useState(null)
  const [orden, setOrden] = useState("fecha_desc")
  const [todoElTiempo, setTodoElTiempo] = useState(false)
  const [pendientes, setPendientes] = useState(false)
  const [page, setPage] = useState(1)
  const [seleccion, setSeleccion] = useState(new Set())
  const [editando, setEditando] = useState(null)

  const filtros = {
    month: todoElTiempo ? undefined : mes,
    tipo: tipo === "todos" ? undefined : tipo,
    categoria_id: categoria ?? undefined,
    q: q || undefined,
    orden,
    pendientes: pendientes || undefined,
    page,
    size: TAM,
  }
  const { data, isLoading, isFetching } = useMovimientos(filtros)
  const items = useMemo(() => data?.items ?? [], [data])

  const grupos = useMemo(() => {
    if (!orden.startsWith("fecha")) return [[null, items]]
    const mapa = new Map()
    items.forEach((m) => mapa.set(m.fecha, [...(mapa.get(m.fecha) ?? []), m]))
    return [...mapa.entries()]
  }, [items, orden])

  const limpiarSeleccion = () => setSeleccion(new Set())
  const borrarVarios = useAccion((ids) => api.eliminarVarios(ids), {
    exito: (r) => `${r.procesados} movimientos eliminados`,
    onSuccess: limpiarSeleccion,
  })
  const categorizar = useAccion(({ ids, cat }) => api.categorizarVarios(ids, cat), {
    exito: (r) => `${r.procesados} movimientos recategorizados`,
    onSuccess: limpiarSeleccion,
  })
  const importar = useAccion((archivo) => api.importarCsv(archivo), {
    onSuccess: (r) =>
      notifications.show({
        title: `${r.importados} movimientos importados`,
        message: r.errores.length ? `${r.errores.length} filas con error: ${r.errores.slice(0, 2).join("; ")}` : "Sin errores",
        color: r.errores.length ? "yellow" : "teal",
        autoClose: 6000,
      }),
  })

  const exportar = async () => {
    const res = await api.exportarCsv(todoElTiempo ? undefined : mes)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement("a"), { href: url, download: `solven_${todoElTiempo ? "todo" : mes}.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  const alternar = (id) =>
    setSeleccion((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const todosSeleccionados = items.length > 0 && items.every((m) => seleccion.has(m.id))
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  const totalPaginas = Math.max(1, Math.ceil((data?.total ?? 0) / TAM))
  const neto = (data?.suma_ingresos ?? 0) - (data?.suma_gastos ?? 0)

  return (
    <>
      <PageHeader titulo="Movimientos" descripcion={todoElTiempo ? "Todo el historial" : nombreMes(mes)} icono={ArrowLeftRight}>
        <FileButton onChange={(f) => f && importar.mutate(f)} accept=".csv,text/csv">
          {(props) => (
            <Tooltip label="Columnas: fecha, tipo, monto, descripcion, categoria, contraparte, direccion_deuda" multiline w={260}>
              <Button {...props} variant="default" leftSection={<Upload size={15} />} loading={importar.isPending}>
                Importar
              </Button>
            </Tooltip>
          )}
        </FileButton>
        <Button variant="default" leftSection={<Download size={15} />} onClick={exportar}>
          Exportar CSV
        </Button>
        <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={nuevoMovimiento}>
          Nuevo
        </Button>
      </PageHeader>

      <Seccion p="md" mb="md" className="fade-in fade-in-1">
        <Group gap="sm" wrap="wrap">
          <TextInput
            placeholder="Buscar descripción o persona…"
            leftSection={<Search size={16} />}
            value={busqueda}
            onChange={(e) => reset(setBusqueda)(e.currentTarget.value)}
            rightSection={
              busqueda && (
                <ActionIcon variant="subtle" color="gray" size="sm" onClick={() => reset(setBusqueda)("")}>
                  <X size={14} />
                </ActionIcon>
              )
            }
            style={{ flex: 1, minWidth: 220 }}
          />
          <SegmentedControl
            value={tipo}
            onChange={reset((v) => {
              setTipo(v)
              setCategoria(null)
            })}
            data={[
              { value: "todos", label: "Todos" },
              { value: "gasto", label: "Gastos" },
              { value: "ingreso", label: "Ingresos" },
              { value: "deuda", label: "Deudas" },
            ]}
          />
          <Select
            placeholder="Categoría"
            data={categorias.filter((c) => tipo === "todos" || c.tipo === tipo).map((c) => ({ value: String(c.id), label: c.nombre }))}
            value={categoria}
            onChange={reset(setCategoria)}
            clearable
            searchable
            w={170}
            disabled={tipo === "deuda"}
          />
          <Select
            value={orden}
            onChange={reset(setOrden)}
            w={170}
            allowDeselect={false}
            data={[
              { value: "fecha_desc", label: "Más recientes" },
              { value: "fecha_asc", label: "Más antiguos" },
              { value: "monto_desc", label: "Mayor monto" },
              { value: "monto_asc", label: "Menor monto" },
            ]}
          />
        </Group>
        <Group mt="sm" gap="lg">
          <Switch label="Todo el historial" checked={todoElTiempo} onChange={(e) => reset(setTodoElTiempo)(e.currentTarget.checked)} size="sm" />
          <Switch label="Solo deudas pendientes" checked={pendientes} onChange={(e) => reset(setPendientes)(e.currentTarget.checked)} size="sm" color="yellow" />
        </Group>
      </Seccion>

      <Group gap="sm" mb="md" className="fade-in fade-in-2">
        <Badge size="lg" variant="default" styles={{ root: { textTransform: "none" } }}>
          {data?.total ?? 0} movimientos
        </Badge>
        <Badge size="lg" variant="light" color="teal" styles={{ root: { textTransform: "none" } }} className="num">
          +{dinero(data?.suma_ingresos ?? 0)}
        </Badge>
        <Badge size="lg" variant="light" color="pink" styles={{ root: { textTransform: "none" } }} className="num">
          −{dinero(data?.suma_gastos ?? 0)}
        </Badge>
        <Badge size="lg" variant="light" color={neto >= 0 ? "cyan" : "red"} styles={{ root: { textTransform: "none" } }} className="num">
          Neto {dinero(neto)}
        </Badge>
        {isFetching && !isLoading && (
          <Text size="xs" c="dimmed">
            actualizando…
          </Text>
        )}
      </Group>

      <Seccion p="xs" className="fade-in fade-in-3">
        {isLoading ? (
          <Stack p="md">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} h={48} radius="md" />
            ))}
          </Stack>
        ) : items.length === 0 ? (
          <Vacio icono={Search} titulo="No hay movimientos con esos filtros" texto="Prueba con otra búsqueda o cambia de mes.">
            <Button variant="light" size="xs" onClick={nuevoMovimiento}>
              Registrar uno
            </Button>
          </Vacio>
        ) : (
          <>
            <Group px="md" py="xs" gap="md">
              <Checkbox
                size="sm"
                radius="sm"
                checked={todosSeleccionados}
                indeterminate={seleccion.size > 0 && !todosSeleccionados}
                onChange={() => setSeleccion(todosSeleccionados ? new Set() : new Set(items.map((m) => m.id)))}
                label={<Text size="xs" c="dimmed">Seleccionar página</Text>}
              />
            </Group>
            <Stack gap={0}>
              {grupos.map(([fecha, lista]) => (
                <Box key={fecha ?? "todos"}>
                  {fecha && (
                    <Group justify="space-between" px="md" pt="md" pb={4}>
                      <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: ".06em" }}>
                        {fechaLarga(fecha)}
                      </Text>
                      <Text size="xs" c="dimmed" className="num">
                        {dinero(lista.reduce((s, m) => s + (m.tipo === "ingreso" ? m.monto : m.tipo === "gasto" ? -m.monto : 0), 0))}
                      </Text>
                    </Group>
                  )}
                  {lista.map((m) => (
                    <FilaMovimiento key={m.id} m={m} categoria={porId[m.categoria_id]} seleccionado={seleccion.has(m.id)} onSeleccionar={alternar} onEditar={setEditando} />
                  ))}
                </Box>
              ))}
            </Stack>
            {totalPaginas > 1 && (
              <Group justify="center" py="md">
                <Pagination total={totalPaginas} value={page} onChange={setPage} radius="md" />
              </Group>
            )}
          </>
        )}
      </Seccion>

      <Affix position={{ bottom: 24, left: "50%" }} style={{ transform: "translateX(-50%)" }}>
        <Transition mounted={seleccion.size > 0} transition="slide-up">
          {(styles) => (
            <Paper style={styles} p="sm" px="md" radius="xl" shadow="xl" className="grad-border glow">
              <Group gap="sm" wrap="nowrap">
                <Badge variant="filled" color="cyan" size="lg" circle>
                  {seleccion.size}
                </Badge>
                <Text size="sm" fw={500}>
                  seleccionados
                </Text>
                <Menu position="top" shadow="lg">
                  <Menu.Target>
                    <Button size="xs" variant="default" leftSection={<Tags size={14} />}>
                      Categorizar
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown mah={300} style={{ overflowY: "auto" }}>
                    {["gasto", "ingreso"].map((t) => (
                      <Box key={t}>
                        <Menu.Label>{t === "gasto" ? "Gastos" : "Ingresos"}</Menu.Label>
                        {categorias
                          .filter((c) => c.tipo === t)
                          .map((c) => (
                            <Menu.Item key={c.id} leftSection={<Icono nombre={c.icono} size={14} color={c.color} />} onClick={() => categorizar.mutate({ ids: [...seleccion], cat: c.id })}>
                              {c.nombre}
                            </Menu.Item>
                          ))}
                      </Box>
                    ))}
                  </Menu.Dropdown>
                </Menu>
                <Button
                  size="xs"
                  color="red"
                  variant="light"
                  leftSection={<Trash2 size={14} />}
                  loading={borrarVarios.isPending}
                  onClick={() =>
                    modals.openConfirmModal({
                      title: `¿Eliminar ${seleccion.size} movimientos?`,
                      children: <Text size="sm">No se puede deshacer.</Text>,
                      labels: { confirm: "Eliminar", cancel: "Cancelar" },
                      confirmProps: { color: "red" },
                      onConfirm: () => borrarVarios.mutate([...seleccion]),
                    })
                  }
                >
                  Eliminar
                </Button>
                <ActionIcon variant="subtle" color="gray" onClick={limpiarSeleccion}>
                  <X size={16} />
                </ActionIcon>
              </Group>
            </Paper>
          )}
        </Transition>
      </Affix>

      <TransactionModal opened={Boolean(editando)} onClose={() => setEditando(null)} inicial={editando} editarId={editando?.id} />
    </>
  )
}
