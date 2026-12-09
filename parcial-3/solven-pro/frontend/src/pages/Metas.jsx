import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  ActionIcon, Badge, Box, Button, Card, ColorSwatch, Drawer, Group, Menu, Modal, NumberInput, RingProgress,
  SegmentedControl, SimpleGrid, Skeleton, Stack, Text, TextInput, ThemeIcon, Timeline,
} from "@mantine/core"
import { DateInput } from "@mantine/dates"
import { modals } from "@mantine/modals"
import { CalendarClock, MoreVertical, Pencil, PiggyBank, Plus, Target, Trash2, TrendingUp, Trophy } from "lucide-react"
import { useAccion, useAportaciones, useMetas } from "../hooks/data"
import { api } from "../lib/api"
import { dinero, fechaLarga, hoyISO } from "../lib/format"
import { Icono, PALETA } from "../lib/icons"
import { Dinero, PageHeader, Seccion, Vacio } from "../components/ui"

const ICONOS_META = ["target", "laptop", "plane", "shield", "home", "car", "bike", "gift", "graduation-cap", "smartphone", "music", "piggy-bank"]

function FormMeta({ opened, onClose, editar }) {
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{editar ? "Editar meta" : "Nueva meta de ahorro"}</Text>}>
      <CuerpoMeta key={editar?.id ?? "nueva"} editar={editar} onClose={onClose} />
    </Modal>
  )
}

function CuerpoMeta({ onClose, editar }) {
  const [f, setF] = useState(() => (editar ? { ...editar } : { nombre: "", objetivo: "", fecha_limite: null, color: "#a78bfa", icono: "target" }))
  const guardar = useAccion(
    () => {
      const d = { nombre: f.nombre, objetivo: Number(f.objetivo), fecha_limite: f.fecha_limite || null, color: f.color, icono: f.icono }
      return editar ? api.editarMeta(editar.id, d) : api.crearMeta(d)
    },
    { exito: editar ? "Meta actualizada" : "¡Meta creada! A ahorrar 💪", onSuccess: onClose },
  )
  return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          guardar.mutate()
        }}
      >
        <Stack>
          <TextInput label="¿Para qué ahorras?" placeholder="Laptop, viaje, fondo de emergencia…" required value={f.nombre ?? ""} onChange={(e) => setF({ ...f, nombre: e.currentTarget.value })} data-autofocus />
          <NumberInput label="Objetivo" prefix="$" thousandSeparator="," min={1} required size="lg" value={f.objetivo ?? ""} onChange={(v) => setF({ ...f, objetivo: v })} />
          <DateInput label="Fecha límite (opcional)" clearable minDate={hoyISO()} value={f.fecha_limite} onChange={(v) => setF({ ...f, fecha_limite: v })} valueFormat="D [de] MMMM YYYY" />
          <div>
            <Text size="sm" fw={500} mb={6}>
              Ícono y color
            </Text>
            <Group gap={6} mb="sm">
              {ICONOS_META.map((i) => (
                <ActionIcon key={i} size={36} variant={f.icono === i ? "filled" : "default"} color={f.icono === i ? f.color : undefined} onClick={() => setF({ ...f, icono: i })} style={f.icono === i ? { background: f.color } : undefined}>
                  <Icono nombre={i} size={17} />
                </ActionIcon>
              ))}
            </Group>
            <Group gap={6}>
              {PALETA.map((c) => (
                <ColorSwatch key={c} color={c} size={24} component="button" type="button" onClick={() => setF({ ...f, color: c })} style={{ cursor: "pointer", outline: f.color === c ? "2px solid white" : "none", outlineOffset: 2 }} />
              ))}
            </Group>
          </div>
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

function DetalleMeta({ meta, onClose }) {
  const { data: aportes = [] } = useAportaciones(meta?.id)
  const [modo, setModo] = useState("aportar")
  const [monto, setMonto] = useState("")
  const aportar = useAccion(() => api.aportar(meta.id, { monto: modo === "aportar" ? Number(monto) : -Number(monto) }), {
    exito: modo === "aportar" ? "Aportación registrada" : "Retiro registrado",
    onSuccess: () => setMonto(""),
  })
  const quitar = useAccion((aid) => api.eliminarAportacion(meta.id, aid), { exito: "Aportación eliminada" })
  if (!meta) return null
  return (
    <Drawer opened={Boolean(meta)} onClose={onClose} position="right" size="md" title={<Group gap="sm"><Icono nombre={meta.icono} color={meta.color} /><Text fw={700}>{meta.nombre}</Text></Group>}>
      <Stack>
        <Group justify="center">
          <RingProgress
            size={190}
            thickness={14}
            roundCaps
            sections={[{ value: meta.porcentaje, color: meta.color }]}
            label={
              <Stack gap={0} align="center">
                <Text fz={30} fw={800} className="num">
                  {meta.porcentaje.toFixed(0)}%
                </Text>
                <Text size="xs" c="dimmed">
                  {dinero(meta.ahorrado)}
                </Text>
              </Stack>
            }
          />
        </Group>
        <SimpleGrid cols={2}>
          <Box p="sm" style={{ borderRadius: 12, background: "rgba(148,163,184,.06)" }}>
            <Text size="xs" c="dimmed">Te falta</Text>
            <Text fw={700} className="num">{dinero(meta.restante)}</Text>
          </Box>
          <Box p="sm" style={{ borderRadius: 12, background: "rgba(148,163,184,.06)" }}>
            <Text size="xs" c="dimmed">Ritmo sugerido</Text>
            <Text fw={700} className="num">{meta.aporte_mensual_sugerido ? `${dinero(meta.aporte_mensual_sugerido)}/mes` : "—"}</Text>
          </Box>
        </SimpleGrid>
        <Card className="glass" p="md">
          <SegmentedControl fullWidth value={modo} onChange={setModo} data={[{ value: "aportar", label: "Aportar" }, { value: "retirar", label: "Retirar" }]} mb="sm" />
          <Group align="flex-end" wrap="nowrap">
            <NumberInput style={{ flex: 1 }} prefix="$" thousandSeparator="," min={1} placeholder="Monto" value={monto} onChange={setMonto} />
            <Button onClick={() => aportar.mutate()} loading={aportar.isPending} disabled={!monto} color={modo === "aportar" ? "teal" : "orange"}>
              {modo === "aportar" ? "Aportar" : "Retirar"}
            </Button>
          </Group>
        </Card>
        <Text fw={600} size="sm" mt="sm">
          Historial
        </Text>
        {aportes.length === 0 ? (
          <Text size="sm" c="dimmed">
            Sin aportaciones todavía.
          </Text>
        ) : (
          <Timeline bulletSize={20} lineWidth={2}>
            {aportes.map((a) => (
              <Timeline.Item key={a.id} color={a.monto > 0 ? "teal" : "orange"} bullet={a.monto > 0 ? <TrendingUp size={11} /> : null}>
                <Group justify="space-between" wrap="nowrap">
                  <div>
                    <Text size="sm" fw={600} c={a.monto > 0 ? "teal.3" : "orange.3"} className="num">
                      {a.monto > 0 ? "+" : "−"}
                      {dinero(Math.abs(a.monto))}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {fechaLarga(a.fecha)}
                      {a.nota && ` · ${a.nota}`}
                    </Text>
                  </div>
                  <ActionIcon variant="subtle" color="gray" size="sm" onClick={() => quitar.mutate(a.id)}>
                    <Trash2 size={13} />
                  </ActionIcon>
                </Group>
              </Timeline.Item>
            ))}
          </Timeline>
        )}
      </Stack>
    </Drawer>
  )
}

function TarjetaMeta({ g, onAbrir, onEditar }) {
  const eliminar = useAccion(() => api.eliminarMeta(g.id), { exito: "Meta eliminada" })
  return (
    <Card className="glass card-hover fade-in" p="lg" style={{ cursor: "pointer", overflow: "hidden" }} onClick={() => onAbrir(g)}>
      <Box pos="absolute" top={-60} right={-60} w={160} h={160} style={{ borderRadius: "50%", background: `radial-gradient(circle, ${g.color}33, transparent 70%)` }} />
      <Group justify="space-between" align="flex-start" wrap="nowrap" pos="relative">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={44} radius="md" style={{ background: `${g.color}22`, color: g.color }}>
            <Icono nombre={g.icono} size={22} />
          </ThemeIcon>
          <div>
            <Text fw={700}>{g.nombre}</Text>
            {g.completada ? (
              <Badge size="xs" color="teal" leftSection={<Trophy size={10} />}>
                ¡Lograda!
              </Badge>
            ) : g.fecha_limite ? (
              <Group gap={4}>
                <CalendarClock size={12} color="#94a3b8" />
                <Text size="xs" c={g.dias_restantes < 30 ? "yellow.4" : "dimmed"}>
                  {g.dias_restantes >= 0 ? `${g.dias_restantes} días restantes` : "Fecha vencida"}
                </Text>
              </Group>
            ) : (
              <Text size="xs" c="dimmed">Sin fecha límite</Text>
            )}
          </div>
        </Group>
        <Menu position="bottom-end">
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" onClick={(e) => e.stopPropagation()}>
              <MoreVertical size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown onClick={(e) => e.stopPropagation()}>
            <Menu.Item leftSection={<Pencil size={14} />} onClick={() => onEditar(g)}>
              Editar
            </Menu.Item>
            <Menu.Item
              color="red"
              leftSection={<Trash2 size={14} />}
              onClick={() =>
                modals.openConfirmModal({
                  title: `¿Eliminar «${g.nombre}»?`,
                  children: <Text size="sm">Se borrarán también sus aportaciones.</Text>,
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
      <Group mt="lg" justify="space-between" align="center" wrap="nowrap">
        <div>
          <Text fz={26} fw={800} ff="heading">
            <Dinero valor={g.ahorrado} />
          </Text>
          <Text size="xs" c="dimmed" className="num">
            de {dinero(g.objetivo)}
          </Text>
          {g.aporte_mensual_sugerido && !g.completada && (
            <Badge mt="sm" variant="light" color="gray" styles={{ root: { textTransform: "none" } }}>
              Ahorra {dinero(g.aporte_mensual_sugerido)}/mes
            </Badge>
          )}
        </div>
        <RingProgress
          size={92}
          thickness={9}
          roundCaps
          sections={[{ value: g.porcentaje, color: g.color }]}
          label={
            <Text ta="center" fw={800} size="sm" className="num">
              {g.porcentaje.toFixed(0)}%
            </Text>
          }
        />
      </Group>
    </Card>
  )
}

export default function Metas() {
  const [params, setParams] = useSearchParams()
  const { data = [], isLoading } = useMetas()
  const [form, setForm] = useState(params.get("nueva") === "1")
  const [editar, setEditar] = useState(null)
  const [abierta, setAbierta] = useState(null)
  const actual = abierta ? data.find((g) => g.id === abierta.id) ?? null : null
  const ahorrado = data.reduce((s, g) => s + g.ahorrado, 0)
  const objetivo = data.reduce((s, g) => s + g.objetivo, 0)

  return (
    <>
      <PageHeader titulo="Metas de ahorro" descripcion="Aparta dinero para lo que de verdad quieres" icono={Target}>
        <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={() => setForm(true)}>
          Nueva meta
        </Button>
      </PageHeader>
      {isLoading ? (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} h={210} radius="lg" />
          ))}
        </SimpleGrid>
      ) : data.length === 0 ? (
        <Seccion>
          <Vacio icono={PiggyBank} titulo="Todavía no tienes metas" texto="Crea una y te diremos cuánto apartar cada mes para llegar a tiempo." h={300}>
            <Button variant="light" onClick={() => setForm(true)}>
              Crear mi primera meta
            </Button>
          </Vacio>
        </Seccion>
      ) : (
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 1, sm: 3 }} className="fade-in">
            {[
              ["Ahorrado en metas", ahorrado, "teal"],
              ["Objetivo total", objetivo, "violet"],
              ["Te falta", Math.max(0, objetivo - ahorrado), "cyan"],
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
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            {data.map((g) => (
              <TarjetaMeta key={g.id} g={g} onAbrir={setAbierta} onEditar={setEditar} />
            ))}
          </SimpleGrid>
        </Stack>
      )}
      <FormMeta
        opened={form || Boolean(editar)}
        editar={editar}
        onClose={() => {
          setForm(false)
          setEditar(null)
          if (params.get("nueva")) setParams({})
        }}
      />
      <DetalleMeta meta={actual} onClose={() => setAbierta(null)} />
    </>
  )
}

