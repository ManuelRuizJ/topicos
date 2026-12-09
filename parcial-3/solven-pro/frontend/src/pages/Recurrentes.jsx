import { useState } from "react"
import {
  ActionIcon, Badge, Box, Button, Card, Group, Menu, Modal, NumberInput, SegmentedControl, Select, SimpleGrid, Skeleton,
  Stack, Switch, Text, TextInput, Tooltip,
} from "@mantine/core"
import { modals } from "@mantine/modals"
import { CalendarCheck, CheckCheck, MoreVertical, Pencil, Plus, Repeat, Trash2, Zap } from "lucide-react"
import { useMes } from "../context/app"
import { useAccion, useCategorias, useCategoriasPorId, useRecurrentes } from "../hooks/data"
import { api } from "../lib/api"
import { COLORES_TIPO, dayjs, dinero, nombreMes } from "../lib/format"
import { Dinero, IconoCategoria, PageHeader, Seccion, Vacio } from "../components/ui"

function FormRecurrente({ opened, onClose, editar }) {
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{editar ? "Editar recurrente" : "Nuevo pago o ingreso fijo"}</Text>}>
      <CuerpoRecurrente key={editar?.id ?? "nuevo"} editar={editar} onClose={onClose} />
    </Modal>
  )
}

function CuerpoRecurrente({ onClose, editar }) {
  const { data: categorias = [] } = useCategorias()
  const [f, setF] = useState(() =>
    editar
      ? { ...editar, categoria_id: editar.categoria_id ? String(editar.categoria_id) : null }
      : { tipo: "gasto", monto: "", descripcion: "", categoria_id: null, dia: 1, activo: true },
  )
  const guardar = useAccion(
    () => {
      const d = { monto: Number(f.monto), descripcion: f.descripcion, categoria_id: f.categoria_id ? Number(f.categoria_id) : null, dia: Number(f.dia), activo: f.activo }
      return editar ? api.editarRecurrente(editar.id, d) : api.crearRecurrente({ ...d, tipo: f.tipo })
    },
    { exito: editar ? "Recurrente actualizado" : "Recurrente creado", onSuccess: onClose },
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
            <SegmentedControl
              fullWidth
              value={f.tipo}
              onChange={(tipo) => setF({ ...f, tipo, categoria_id: null })}
              data={[
                { value: "gasto", label: "Pago fijo" },
                { value: "ingreso", label: "Ingreso fijo" },
              ]}
              color={f.tipo === "gasto" ? "pink" : "teal"}
            />
          )}
          <TextInput label="Descripción" placeholder="Spotify, renta, mesada…" required value={f.descripcion ?? ""} onChange={(e) => setF({ ...f, descripcion: e.currentTarget.value })} data-autofocus />
          <Group grow>
            <NumberInput label="Monto" prefix="$" thousandSeparator="," min={0.01} decimalScale={2} required value={f.monto ?? ""} onChange={(v) => setF({ ...f, monto: v })} />
            <NumberInput label="Día del mes" min={1} max={28} required value={f.dia ?? 1} onChange={(v) => setF({ ...f, dia: v })} description="Del 1 al 28" />
          </Group>
          <Select
            label="Categoría"
            clearable
            value={f.categoria_id}
            onChange={(v) => setF({ ...f, categoria_id: v })}
            data={categorias.filter((c) => c.tipo === (editar?.tipo ?? f.tipo)).map((c) => ({ value: String(c.id), label: c.nombre }))}
          />
          <Switch label="Activo" checked={f.activo ?? true} onChange={(e) => setF({ ...f, activo: e.currentTarget.checked })} />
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

function FilaRecurrente({ r, categoria, onEditar }) {
  const { mes } = useMes()
  const aplicar = useAccion(() => api.aplicarRecurrente(r.id, mes), { exito: `«${r.descripcion}» registrado en ${nombreMes(mes)}` })
  const alternar = useAccion(() => api.editarRecurrente(r.id, { activo: !r.activo }), { exito: r.activo ? "Pausado" : "Reactivado" })
  const eliminar = useAccion(() => api.eliminarRecurrente(r.id), { exito: "Recurrente eliminado" })
  return (
    <Group wrap="nowrap" gap="md" p="md" className="row-hover" style={{ borderRadius: 14, opacity: r.activo ? 1 : 0.5 }}>
      <Stack gap={0} align="center" w={46} style={{ flexShrink: 0 }}>
        <Text size="10px" c="dimmed" tt="uppercase">día</Text>
        <Text fz={22} fw={800} ff="heading" lh={1}>
          {r.dia}
        </Text>
      </Stack>
      <IconoCategoria categoria={categoria} tipo={r.tipo} />
      <Box style={{ flex: 1, minWidth: 0 }}>
        <Text fw={600} truncate>
          {r.descripcion}
        </Text>
        <Group gap={6} mt={2}>
          {r.aplicado_este_mes ? (
            <Badge size="xs" color="teal" variant="light" leftSection={<CheckCheck size={10} />}>
              Registrado
            </Badge>
          ) : r.vencido ? (
            <Badge size="xs" color="orange" variant="light">
              Pendiente de registrar
            </Badge>
          ) : (
            <Badge size="xs" color="gray" variant="light">
              Próximo: {dayjs(r.proxima_fecha).format("D MMM")}
            </Badge>
          )}
          {!r.activo && (
            <Badge size="xs" color="gray">
              Pausado
            </Badge>
          )}
        </Group>
      </Box>
      <Text fw={700} c={COLORES_TIPO[r.tipo]} className="num">
        {r.tipo === "gasto" ? "−" : "+"}
        {dinero(r.monto)}
      </Text>
      {!r.aplicado_este_mes && r.activo && (
        <Tooltip label={`Registrar en ${nombreMes(mes)}`}>
          <ActionIcon variant="light" color="cyan" onClick={() => aplicar.mutate()} loading={aplicar.isPending}>
            <CalendarCheck size={16} />
          </ActionIcon>
        </Tooltip>
      )}
      <Menu position="bottom-end">
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray">
            <MoreVertical size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<Pencil size={14} />} onClick={() => onEditar(r)}>
            Editar
          </Menu.Item>
          <Menu.Item leftSection={<Repeat size={14} />} onClick={() => alternar.mutate()}>
            {r.activo ? "Pausar" : "Reactivar"}
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<Trash2 size={14} />}
            onClick={() =>
              modals.openConfirmModal({
                title: `¿Eliminar «${r.descripcion}»?`,
                children: <Text size="sm">Los movimientos ya registrados se conservan.</Text>,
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
  )
}

export default function Recurrentes() {
  const { data = [], isLoading } = useRecurrentes()
  const porId = useCategoriasPorId()
  const [form, setForm] = useState(false)
  const [editar, setEditar] = useState(null)
  const vencidos = data.filter((r) => r.vencido)
  const aplicarTodos = useAccion(api.aplicarVencidos, { exito: (r) => `${r.length} movimientos registrados` })
  const activos = data.filter((r) => r.activo)
  const fijosGasto = activos.filter((r) => r.tipo === "gasto").reduce((s, r) => s + r.monto, 0)
  const fijosIngreso = activos.filter((r) => r.tipo === "ingreso").reduce((s, r) => s + r.monto, 0)

  return (
    <>
      <PageHeader titulo="Recurrentes" descripcion="Suscripciones, pagos e ingresos que se repiten cada mes" icono={Repeat}>
        {vencidos.length > 0 && (
          <Button variant="light" color="orange" leftSection={<Zap size={15} />} onClick={() => aplicarTodos.mutate()} loading={aplicarTodos.isPending}>
            Registrar {vencidos.length} pendientes
          </Button>
        )}
        <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={() => setForm(true)}>
          Nuevo
        </Button>
      </PageHeader>

      <SimpleGrid cols={{ base: 1, sm: 3 }} mb="lg" className="fade-in">
        {[
          ["Ingresos fijos al mes", fijosIngreso, "teal"],
          ["Pagos fijos al mes", fijosGasto, "pink"],
          ["Libre después de fijos", fijosIngreso - fijosGasto, "cyan"],
        ].map(([t, v, c]) => (
          <Card key={t} className="glass" p="lg">
            <Text size="xs" c="dimmed" tt="uppercase" fw={600} style={{ letterSpacing: ".07em" }}>
              {t}
            </Text>
            <Text fz={26} fw={800} ff="heading" c={`${c}.3`}>
              <Dinero valor={v} />
            </Text>
          </Card>
        ))}
      </SimpleGrid>

      <Seccion p="xs" className="fade-in fade-in-2">
        {isLoading ? (
          <Stack p="md">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} h={56} />
            ))}
          </Stack>
        ) : data.length === 0 ? (
          <Vacio icono={Repeat} titulo="Sin recurrentes" texto="Registra tu mesada, beca, Spotify o el gym una sola vez y aplícalos cada mes con un clic." h={260}>
            <Button variant="light" onClick={() => setForm(true)}>
              Agregar el primero
            </Button>
          </Vacio>
        ) : (
          <Stack gap={0}>
            {data.map((r) => (
              <FilaRecurrente key={r.id} r={r} categoria={porId[r.categoria_id]} onEditar={setEditar} />
            ))}
          </Stack>
        )}
      </Seccion>

      <FormRecurrente
        opened={form || Boolean(editar)}
        editar={editar}
        onClose={() => {
          setForm(false)
          setEditar(null)
        }}
      />
    </>
  )
}
