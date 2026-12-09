import { useState } from "react"
import {
  ActionIcon, Badge, Box, Button, Card, ColorSwatch, Group, Modal, SegmentedControl, SimpleGrid, Stack, Text, TextInput, Tooltip,
} from "@mantine/core"
import { useQuery } from "@tanstack/react-query"
import { modals } from "@mantine/modals"
import { Lock, Pencil, Plus, Tags, Trash2 } from "lucide-react"
import { useAccion, useCategorias } from "../hooks/data"
import { api } from "../lib/api"
import { dinero, fechaLarga } from "../lib/format"
import { ICONOS, Icono, PALETA } from "../lib/icons"
import { IconoCategoria, PageHeader, Seccion } from "../components/ui"

const INVALIDAR = ["categorias", "dashboard", "movimientos", "metricas", "presupuestos"]

function FormCategoria({ opened, onClose, editar }) {
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{editar ? "Editar categoría" : "Nueva categoría"}</Text>} size="lg">
      <CuerpoCategoria key={editar?.id ?? "nueva"} editar={editar} onClose={onClose} />
    </Modal>
  )
}

function CuerpoCategoria({ onClose, editar }) {
  const [f, setF] = useState(() => (editar ? { ...editar } : { nombre: "", tipo: "gasto", color: "#38bdf8", icono: "tag" }))
  const guardar = useAccion(
    () => (editar ? api.editarCategoria(editar.id, { nombre: f.nombre, color: f.color, icono: f.icono }) : api.crearCategoria(f)),
    { exito: editar ? "Categoría actualizada" : "Categoría creada", onSuccess: onClose, invalidar: INVALIDAR },
  )
  return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          guardar.mutate()
        }}
      >
        <Stack>
          <Group align="flex-end" wrap="nowrap">
            <IconoCategoria categoria={{ color: f.color, icono: f.icono }} size={52} />
            <TextInput style={{ flex: 1 }} label="Nombre" required minLength={2} maxLength={50} value={f.nombre ?? ""} onChange={(e) => setF({ ...f, nombre: e.currentTarget.value })} data-autofocus />
          </Group>
          {!editar && (
            <SegmentedControl fullWidth value={f.tipo} onChange={(tipo) => setF({ ...f, tipo })} data={[{ value: "gasto", label: "Gasto" }, { value: "ingreso", label: "Ingreso" }]} />
          )}
          <div>
            <Text size="sm" fw={500} mb={6}>Color</Text>
            <Group gap={6}>
              {PALETA.map((c) => (
                <ColorSwatch key={c} color={c} size={26} component="button" type="button" onClick={() => setF({ ...f, color: c })} style={{ cursor: "pointer", outline: f.color === c ? "2px solid white" : "none", outlineOffset: 2 }} />
              ))}
            </Group>
          </div>
          <div>
            <Text size="sm" fw={500} mb={6}>Ícono</Text>
            <SimpleGrid cols={{ base: 8, sm: 12 }} spacing={6}>
              {Object.keys(ICONOS).map((i) => (
                <ActionIcon key={i} size={36} variant={f.icono === i ? "filled" : "default"} onClick={() => setF({ ...f, icono: i })} style={f.icono === i ? { background: f.color } : undefined} aria-label={i}>
                  <Icono nombre={i} size={17} />
                </ActionIcon>
              ))}
            </SimpleGrid>
          </div>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={guardar.isPending} variant="gradient" gradient={{ from: "cyan", to: "violet" }}>Guardar</Button>
          </Group>
        </Stack>
      </form>
  )
}

function TarjetaCategoria({ c, onEditar }) {
  const { data: s } = useQuery({ queryKey: ["categorias", "stats", c.id], queryFn: () => api.statsCategoria(c.id), staleTime: 30_000 })
  const eliminar = useAccion(() => api.eliminarCategoria(c.id), { exito: "Categoría eliminada", invalidar: INVALIDAR })
  return (
    <Card className="glass card-hover" p="md">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <Group gap="sm" wrap="nowrap">
          <IconoCategoria categoria={c} size={42} />
          <div>
            <Text fw={600}>{c.nombre}</Text>
            <Text size="xs" c="dimmed">
              {s ? `${s.movimientos} movimientos · ${dinero(s.total)}` : "…"}
            </Text>
          </div>
        </Group>
        {c.sistema ? (
          <Tooltip label="Categoría del sistema">
            <Lock size={14} color="#64748b" />
          </Tooltip>
        ) : (
          <Group gap={2}>
            <ActionIcon variant="subtle" color="gray" size="sm" onClick={() => onEditar(c)}>
              <Pencil size={14} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="red"
              size="sm"
              onClick={() =>
                modals.openConfirmModal({
                  title: `¿Eliminar «${c.nombre}»?`,
                  children: <Text size="sm">Sus movimientos se conservan como «Sin categoría» y se borran sus presupuestos.</Text>,
                  labels: { confirm: "Eliminar", cancel: "Cancelar" },
                  confirmProps: { color: "red" },
                  onConfirm: () => eliminar.mutate(),
                })
              }
            >
              <Trash2 size={14} />
            </ActionIcon>
          </Group>
        )}
      </Group>
      {s?.movimientos > 0 && (
        <Group gap="lg" mt="sm">
          <Box>
            <Text size="10px" c="dimmed" tt="uppercase">Promedio</Text>
            <Text size="sm" fw={600} className="num">{dinero(s.promedio)}</Text>
          </Box>
          <Box>
            <Text size="10px" c="dimmed" tt="uppercase">Último</Text>
            <Text size="sm" fw={600}>{fechaLarga(s.ultima)}</Text>
          </Box>
        </Group>
      )}
    </Card>
  )
}

export default function Categorias() {
  const { data = [] } = useCategorias()
  const [form, setForm] = useState(false)
  const [editar, setEditar] = useState(null)
  return (
    <>
      <PageHeader titulo="Categorías" descripcion="Organiza tus movimientos a tu manera" icono={Tags}>
        <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={() => setForm(true)}>
          Nueva categoría
        </Button>
      </PageHeader>
      <Stack gap="lg">
        {[["gasto", "Gastos"], ["ingreso", "Ingresos"]].map(([tipo, titulo]) => (
          <Seccion key={tipo} titulo={titulo} extra={<Badge variant="default">{data.filter((c) => c.tipo === tipo).length}</Badge>} className="fade-in">
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 4 }}>
              {data.filter((c) => c.tipo === tipo).map((c) => (
                <TarjetaCategoria key={c.id} c={c} onEditar={setEditar} />
              ))}
            </SimpleGrid>
          </Seccion>
        ))}
      </Stack>
      <FormCategoria opened={form || Boolean(editar)} editar={editar} onClose={() => { setForm(false); setEditar(null) }} />
    </>
  )
}
