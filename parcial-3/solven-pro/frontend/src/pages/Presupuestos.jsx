import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  ActionIcon, Badge, Box, Button, Card, Group, Menu, Modal, NumberInput, Progress, RingProgress, Select, SimpleGrid,
  Skeleton, Stack, Text, ThemeIcon, Tooltip,
} from "@mantine/core"
import { modals } from "@mantine/modals"
import { Copy, MoreVertical, Pencil, PieChart, Plus, Sparkles, Trash2, Wand2 } from "lucide-react"
import { useMes } from "../context/app"
import { useAccion, useCategorias, usePresupuestos, useSugerencias } from "../hooks/data"
import { api } from "../lib/api"
import { dinero, dineroCorto, moverMes, nombreMes } from "../lib/format"
import { Icono } from "../lib/icons"
import { Dinero, PageHeader, Seccion, Vacio } from "../components/ui"

const COLOR_ESTADO = { ok: "teal", alerta: "yellow", excedido: "red" }
const TEXTO_ESTADO = { ok: "En control", alerta: "Cerca del límite", excedido: "Excedido" }

function FormPresupuesto({ opened, onClose, editar }) {
  const { mes } = useMes()
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{editar ? `Límite de ${editar.categoria}` : `Nuevo presupuesto · ${nombreMes(mes)}`}</Text>}>
      <CuerpoPresupuesto key={editar?.id ?? "nuevo"} editar={editar} onClose={onClose} />
    </Modal>
  )
}

function CuerpoPresupuesto({ onClose, editar }) {
  const { mes } = useMes()
  const { data: categorias = [] } = useCategorias()
  const { data: existentes = [] } = usePresupuestos()
  const [categoria, setCategoria] = useState(editar ? String(editar.categoria_id) : null)
  const [limite, setLimite] = useState(editar?.limite ?? "")
  const usadas = new Set(existentes.map((p) => p.categoria_id))
  const guardar = useAccion(
    () => (editar ? api.editarPresupuesto(editar.id, Number(limite)) : api.crearPresupuesto({ categoria_id: Number(categoria), mes, limite: Number(limite) })),
    { exito: editar ? "Límite actualizado" : "Presupuesto creado", onSuccess: onClose },
  )
  return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          guardar.mutate()
        }}
      >
        <Stack>
          {!editar && (
            <Select
              label="Categoría de gasto"
              required
              searchable
              value={categoria}
              onChange={setCategoria}
              data={categorias.filter((c) => c.tipo === "gasto" && !usadas.has(c.id)).map((c) => ({ value: String(c.id), label: c.nombre }))}
              nothingFoundMessage="Todas tus categorías ya tienen presupuesto"
            />
          )}
          <NumberInput label="Límite mensual" prefix="$" thousandSeparator="," min={1} decimalScale={2} required size="lg" value={limite} onChange={setLimite} data-autofocus />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={guardar.isPending} variant="gradient" gradient={{ from: "cyan", to: "violet" }}>
              Guardar
            </Button>
          </Group>
        </Stack>
      </form>
  )
}

function Sugerencias({ onClose, opened }) {
  const { mes } = useMes()
  const { data = [], isLoading } = useSugerencias({ enabled: opened })
  const { data: existentes = [] } = usePresupuestos()
  const usadas = new Set(existentes.map((p) => p.categoria_id))
  const pendientes = data.filter((s) => !usadas.has(s.categoria_id))
  const aplicar = useAccion(
    async () => {
      for (const s of pendientes) await api.crearPresupuesto({ categoria_id: s.categoria_id, mes, limite: s.sugerido })
    },
    { exito: "Presupuestos creados a partir de tu historial", onSuccess: onClose },
  )
  return (
    <Modal opened={opened} onClose={onClose} title={<Group gap={8}><Wand2 size={18} color="#22d3ee" /><Text fw={700}>Presupuestos sugeridos</Text></Group>} size="lg">
      <Text size="sm" c="dimmed" mb="md">
        Calculados con tu gasto promedio de los últimos 3 meses, con un 10% menos para ayudarte a ahorrar.
      </Text>
      {isLoading ? (
        <Skeleton h={200} />
      ) : pendientes.length === 0 ? (
        <Vacio titulo="Nada que sugerir" texto="No hay historial suficiente o ya tienes presupuesto en todas tus categorías." h={160} />
      ) : (
        <Stack gap="xs">
          {pendientes.map((s) => (
            <Group key={s.categoria_id} justify="space-between" p="sm" style={{ borderRadius: 12, background: "rgba(148,163,184,.05)" }}>
              <Group gap="sm">
                <Box w={10} h={10} style={{ borderRadius: 3, background: s.color }} />
                <Text size="sm" fw={500}>
                  {s.categoria}
                </Text>
              </Group>
              <Group gap="lg">
                <Text size="xs" c="dimmed" className="num">
                  promedio {dinero(s.promedio)}
                </Text>
                <Text fw={700} c="cyan.3" className="num">
                  {dinero(s.sugerido)}
                </Text>
              </Group>
            </Group>
          ))}
          <Button mt="md" onClick={() => aplicar.mutate()} loading={aplicar.isPending} variant="gradient" gradient={{ from: "cyan", to: "violet" }} leftSection={<Sparkles size={16} />}>
            Crear {pendientes.length} presupuestos
          </Button>
        </Stack>
      )}
    </Modal>
  )
}

function TarjetaPresupuesto({ p, onEditar }) {
  const eliminar = useAccion(() => api.eliminarPresupuesto(p.id), { exito: "Presupuesto eliminado" })
  const color = COLOR_ESTADO[p.estado]
  return (
    <Card className="glass card-hover fade-in" p="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={42} radius="md" style={{ background: `${p.color}22`, color: p.color }}>
            <Icono nombre={p.icono} size={20} />
          </ThemeIcon>
          <div>
            <Text fw={600}>{p.categoria}</Text>
            <Badge size="xs" variant="light" color={color}>
              {TEXTO_ESTADO[p.estado]}
            </Badge>
          </div>
        </Group>
        <Menu position="bottom-end">
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray">
              <MoreVertical size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<Pencil size={14} />} onClick={() => onEditar(p)}>
              Cambiar límite
            </Menu.Item>
            <Menu.Item
              leftSection={<Trash2 size={14} />}
              color="red"
              onClick={() =>
                modals.openConfirmModal({
                  title: `¿Eliminar el presupuesto de ${p.categoria}?`,
                  labels: { confirm: "Eliminar", cancel: "Cancelar" },
                  confirmProps: { color: "red" },
                  onConfirm: () => eliminar.mutate(),
                })
              }
            >
              Eliminar
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
      <Group justify="space-between" align="flex-end" mt="lg">
        <div>
          <Text fz={24} fw={800} ff="heading">
            <Dinero valor={p.gastado} />
          </Text>
          <Text size="xs" c="dimmed" className="num">
            de {dinero(p.limite)}
          </Text>
        </div>
        <Text fz={22} fw={700} c={`${color}.4`} className="num">
          {p.porcentaje.toFixed(0)}%
        </Text>
      </Group>
      <Box pos="relative" mt="sm">
        <Progress value={Math.min(100, p.porcentaje)} color={color} size={10} radius="xl" />
        {p.proyeccion > 0 && p.proyeccion !== p.gastado && (
          <Tooltip label={`A este ritmo cerrarías en ${dinero(p.proyeccion)}`}>
            <Box pos="absolute" top={-3} h={16} w={2} style={{ left: `${Math.min(99, (p.proyeccion / p.limite) * 100)}%`, background: "#fbbf24", borderRadius: 2 }} />
          </Tooltip>
        )}
      </Box>
      <Group justify="space-between" mt="sm">
        <Text size="xs" c="dimmed">
          {p.restante >= 0 ? `Te quedan ${dinero(p.restante)}` : `Te pasaste por ${dinero(-p.restante)}`}
        </Text>
        <Text size="xs" c="yellow.4" className="num">
          Proyección {dineroCorto(p.proyeccion)}
        </Text>
      </Group>
    </Card>
  )
}

export default function Presupuestos() {
  const { mes } = useMes()
  const [params, setParams] = useSearchParams()
  const { data = [], isLoading } = usePresupuestos()
  const [form, setForm] = useState(params.get("nuevo") === "1")
  const [editar, setEditar] = useState(null)
  const [sugerir, setSugerir] = useState(false)
  const copiar = useAccion(() => api.copiarPresupuestos(moverMes(mes, -1), mes), {
    exito: (r) => (r.procesados ? `${r.procesados} presupuestos copiados de ${nombreMes(moverMes(mes, -1))}` : "No había nada nuevo que copiar"),
  })

  const total = data.reduce((s, p) => s + p.limite, 0)
  const gastado = data.reduce((s, p) => s + p.gastado, 0)
  const pct = total ? (gastado / total) * 100 : 0
  const cerrar = () => {
    setForm(false)
    setEditar(null)
    if (params.get("nuevo")) setParams({})
  }

  return (
    <>
      <PageHeader titulo="Presupuestos" descripcion={`Límites por categoría · ${nombreMes(mes)}`} icono={PieChart}>
        <Button variant="default" leftSection={<Copy size={15} />} onClick={() => copiar.mutate()} loading={copiar.isPending}>
          Copiar mes anterior
        </Button>
        <Button variant="light" leftSection={<Wand2 size={15} />} onClick={() => setSugerir(true)}>
          Sugerir con mi historial
        </Button>
        <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={() => setForm(true)}>
          Nuevo
        </Button>
      </PageHeader>

      {isLoading ? (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} h={200} radius="lg" />
          ))}
        </SimpleGrid>
      ) : data.length === 0 ? (
        <Seccion>
          <Vacio icono={PieChart} titulo={`Sin presupuestos en ${nombreMes(mes)}`} texto="Ponle un límite a cada categoría y te avisamos antes de pasarte." h={300}>
            <Group>
              <Button variant="light" onClick={() => setSugerir(true)} leftSection={<Wand2 size={15} />}>
                Sugerir automáticamente
              </Button>
              <Button variant="default" onClick={() => setForm(true)}>
                Crear manualmente
              </Button>
            </Group>
          </Vacio>
        </Seccion>
      ) : (
        <Stack gap="lg">
          <Seccion className="fade-in">
            <Group justify="space-between" wrap="wrap" gap="xl">
              <Group gap="xl">
                <RingProgress
                  size={120}
                  thickness={11}
                  roundCaps
                  sections={data.map((p) => ({ value: total ? (Math.min(p.gastado, p.limite) / total) * 100 : 0, color: p.color, tooltip: `${p.categoria}: ${dinero(p.gastado)}` }))}
                  label={
                    <Text ta="center" fw={800} fz="lg" className="num">
                      {pct.toFixed(0)}%
                    </Text>
                  }
                />
                <div>
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600} style={{ letterSpacing: ".07em" }}>
                    Total presupuestado
                  </Text>
                  <Text fz={30} fw={800} ff="heading">
                    <Dinero valor={gastado} /> <Text span c="dimmed" fz="lg" fw={500}>/ {dinero(total)}</Text>
                  </Text>
                  <Text size="sm" c={total - gastado >= 0 ? "teal.4" : "red.4"}>
                    {total - gastado >= 0 ? `Disponible: ${dinero(total - gastado)}` : `Excedido por ${dinero(gastado - total)}`}
                  </Text>
                </div>
              </Group>
              <Group gap="xl">
                {["ok", "alerta", "excedido"].map((e) => (
                  <Stack key={e} gap={0} align="center">
                    <Text fz={28} fw={800} c={`${COLOR_ESTADO[e]}.4`}>
                      {data.filter((p) => p.estado === e).length}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {TEXTO_ESTADO[e]}
                    </Text>
                  </Stack>
                ))}
              </Group>
            </Group>
          </Seccion>
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            {data.map((p) => (
              <TarjetaPresupuesto key={p.id} p={p} onEditar={setEditar} />
            ))}
          </SimpleGrid>
        </Stack>
      )}

      <FormPresupuesto opened={form || Boolean(editar)} onClose={cerrar} editar={editar} />
      <Sugerencias opened={sugerir} onClose={() => setSugerir(false)} />
    </>
  )
}
