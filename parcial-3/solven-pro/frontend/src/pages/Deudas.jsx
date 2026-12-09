import { useState } from "react"
import { useOutletContext } from "react-router-dom"
import {
  Accordion, Avatar, Badge, Box, Button, Card, Grid, Group, SegmentedControl, SimpleGrid, Skeleton, Stack, Text,
} from "@mantine/core"
import { modals } from "@mantine/modals"
import { CheckCheck, Clock, HandCoins, History, Plus } from "lucide-react"
import { useAccion, useDeudas, useHistorialDeudas, useResumenDeudas } from "../hooks/data"
import { api } from "../lib/api"
import { dinero, fechaLarga, haceCuanto } from "../lib/format"
import { Dinero, PageHeader, Seccion, Vacio } from "../components/ui"

const COLORES = ["cyan", "violet", "pink", "orange", "teal", "indigo", "grape", "lime"]
const colorDe = (nombre) => COLORES[[...nombre].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORES.length]

function TarjetaPersona({ d }) {
  const meDeben = d.direccion_deuda === "me_deben"
  const saldarTodo = useAccion(() => api.saldarPersona(d.contraparte, d.direccion_deuda), {
    exito: meDeben ? `¡${d.contraparte} te pagó! 🎉` : `Le pagaste a ${d.contraparte}`,
  })
  const saldarUno = useAccion((id) => api.saldar(id), { exito: "Deuda saldada" })
  return (
    <Card className="glass card-hover fade-in" p="lg">
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <Avatar color={colorDe(d.contraparte)} radius="xl" size={44}>
            {d.contraparte.slice(0, 2).toUpperCase()}
          </Avatar>
          <div>
            <Text fw={700}>{d.contraparte}</Text>
            <Group gap={4} wrap="nowrap">
              <Clock size={11} color={d.dias > 14 ? "#fbbf24" : "#64748b"} style={{ flexShrink: 0 }} />
              <Text size="xs" c={d.dias > 14 ? "yellow.4" : "dimmed"}>
                {d.dias} días{d.cantidad > 1 && ` · ${d.cantidad} registros`}
              </Text>
            </Group>
          </div>
        </Group>
        <Stack gap={0} align="flex-end">
          <Text size="xs" c="dimmed">
            {meDeben ? "Te debe" : "Le debes"}
          </Text>
          <Text fz={22} fw={800} c={meDeben ? "teal.3" : "orange.3"}>
            <Dinero valor={d.total} />
          </Text>
        </Stack>
      </Group>
      {d.cantidad > 1 && (
        <Accordion variant="unstyled" mt="xs" chevronPosition="left">
          <Accordion.Item value="detalle">
            <Accordion.Control px={0}>
              <Text size="xs" c="dimmed">
                Ver detalle
              </Text>
            </Accordion.Control>
            <Accordion.Panel>
              <Stack gap={6}>
                {d.movimientos.map((m) => (
                  <Group key={m.id} justify="space-between" wrap="nowrap">
                    <Text size="xs" truncate>
                      {m.descripcion} · {fechaLarga(m.fecha)}
                    </Text>
                    <Group gap={6} wrap="nowrap">
                      <Text size="xs" fw={600} className="num">
                        {dinero(m.monto)}
                      </Text>
                      <Button size="compact-xs" variant="subtle" onClick={() => saldarUno.mutate(m.id)}>
                        Saldar
                      </Button>
                    </Group>
                  </Group>
                ))}
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      )}
      <Button
        mt="md"
        fullWidth
        variant="light"
        color={meDeben ? "teal" : "orange"}
        leftSection={<CheckCheck size={16} />}
        loading={saldarTodo.isPending}
        onClick={() =>
          modals.openConfirmModal({
            title: meDeben ? `¿${d.contraparte} ya te pagó ${dinero(d.total)}?` : `¿Ya le pagaste ${dinero(d.total)} a ${d.contraparte}?`,
            labels: { confirm: "Sí, saldar todo", cancel: "Todavía no" },
            confirmProps: { color: "teal" },
            onConfirm: () => saldarTodo.mutate(),
          })
        }
      >
        {meDeben ? "Ya me pagó" : "Ya le pagué"}
      </Button>
    </Card>
  )
}

export default function Deudas() {
  const { nuevoMovimiento } = useOutletContext()
  const { data = [], isLoading } = useDeudas()
  const { data: resumen } = useResumenDeudas()
  const { data: historial = [] } = useHistorialDeudas()
  const [filtro, setFiltro] = useState("todas")
  const lista = data.filter((d) => filtro === "todas" || d.direccion_deuda === filtro)
  const neto = (resumen?.me_deben.total ?? 0) - (resumen?.debo.total ?? 0)

  return (
    <>
      <PageHeader titulo="Deudas" descripcion="Lo que te deben y lo que debes, agrupado por persona" icono={HandCoins}>
        <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={nuevoMovimiento}>
          Registrar deuda
        </Button>
      </PageHeader>

      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} mb="lg" className="fade-in">
        {[
          ["Te deben", resumen?.me_deben.total, "teal", `${resumen?.me_deben.cantidad ?? 0} pendientes`],
          ["Debes", resumen?.debo.total, "orange", `${resumen?.debo.cantidad ?? 0} pendientes`],
          ["Balance neto", neto, neto >= 0 ? "cyan" : "red", neto >= 0 ? "A tu favor" : "En contra"],
          ["Ya cobrado", resumen?.cobradas.total, "violet", `${resumen?.pagadas.total ? dinero(resumen.pagadas.total) + " pagado" : "Historial"}`],
        ].map(([t, v, c, s]) => (
          <Card key={t} className="glass" p="lg">
            <Text size="xs" c="dimmed" tt="uppercase" fw={600} style={{ letterSpacing: ".07em" }}>
              {t}
            </Text>
            <Text fz={26} fw={800} ff="heading" c={`${c}.3`}>
              <Dinero valor={v ?? 0} />
            </Text>
            <Text size="xs" c="dimmed">
              {s}
            </Text>
          </Card>
        ))}
      </SimpleGrid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Group justify="space-between" mb="md">
            <SegmentedControl
              value={filtro}
              onChange={setFiltro}
              data={[
                { value: "todas", label: `Todas (${data.length})` },
                { value: "me_deben", label: "Me deben" },
                { value: "debo", label: "Debo" },
              ]}
            />
          </Group>
          {isLoading ? (
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {[1, 2].map((i) => (
                <Skeleton key={i} h={180} radius="lg" />
              ))}
            </SimpleGrid>
          ) : lista.length === 0 ? (
            <Seccion>
              <Vacio icono={CheckCheck} titulo="¡Sin deudas pendientes!" texto="Escribe «le presté 200 a Luis» en el panel para registrar una." h={240} />
            </Seccion>
          ) : (
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {lista.map((d) => (
                <TarjetaPersona key={`${d.contraparte}-${d.direccion_deuda}`} d={d} />
              ))}
            </SimpleGrid>
          )}
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Seccion titulo={<Group gap={8}><History size={15} color="#94a3b8" /><Text size="sm" fw={600} c="dimmed" tt="uppercase">Saldadas recientemente</Text></Group>} className="fade-in fade-in-2">
            {historial.length === 0 ? (
              <Text size="sm" c="dimmed">
                Aún no has saldado deudas.
              </Text>
            ) : (
              <Stack gap="sm">
                {historial.slice(0, 10).map((m) => (
                  <Group key={m.id} justify="space-between" wrap="nowrap">
                    <Box style={{ minWidth: 0 }}>
                      <Text size="sm" truncate>
                        {m.contraparte}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {m.direccion_deuda === "me_deben" ? "te pagó" : "le pagaste"} · {haceCuanto(m.saldada_en)}
                      </Text>
                    </Box>
                    <Badge variant="light" color={m.direccion_deuda === "me_deben" ? "teal" : "orange"} className="num">
                      {dinero(m.monto)}
                    </Badge>
                  </Group>
                ))}
              </Stack>
            )}
          </Seccion>
        </Grid.Col>
      </Grid>
    </>
  )
}
