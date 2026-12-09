import { useMemo, useState } from "react"
import { Badge, Box, Grid, Group, Progress, SegmentedControl, SimpleGrid, Skeleton, Stack, Text, Tooltip } from "@mantine/core"
import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, PolarAngleAxis, PolarGrid, Radar, RadarChart,
  ReferenceLine, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts"
import { BarChart3, CalendarRange, Flame, TrendingDown, TrendingUp } from "lucide-react"
import { useComparativa, useDiario, useDiasSemana, usePronostico, useSalud, useTendencia, useTop } from "../hooks/data"
import { useMes } from "../context/app"
import { dayjs, dinero, dineroCorto, mesActual, nombreMes } from "../lib/format"
import HealthGauge from "../components/HealthGauge"
import { Dinero, PageHeader, Seccion, TooltipGrafica, Vacio } from "../components/ui"

function Tendencia() {
  const [meses, setMeses] = useState("6")
  const { data = [], isLoading } = useTendencia(Number(meses))
  const promedioGasto = data.length ? data.reduce((s, d) => s + d.gastos, 0) / data.length : 0
  const cerrados = data.filter((d) => d.mes < mesActual() && (d.ingresos || d.gastos))
  const mejorMes = [...cerrados].sort((a, b) => b.balance - a.balance)[0]
  return (
    <Seccion
      titulo="Ingresos vs. gastos"
      className="fade-in fade-in-1"
      extra={<SegmentedControl size="xs" value={meses} onChange={setMeses} data={["3", "6", "12"].map((v) => ({ value: v, label: `${v}m` }))} />}
    >
      {isLoading ? (
        <Skeleton h={300} />
      ) : (
        <Box h={300}>
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="mes" tickFormatter={(m) => nombreMes(m, true)} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={dineroCorto} tickLine={false} axisLine={false} width={70} />
              <RTooltip content={<TooltipGrafica formatoEtiqueta={(m) => nombreMes(m)} />} />
              <ReferenceLine y={promedioGasto} stroke="#fb7185" strokeDasharray="4 4" strokeOpacity={0.5} />
              <Bar dataKey="ingresos" name="Ingresos" fill="#34d399" radius={[6, 6, 0, 0]} maxBarSize={28} />
              <Bar dataKey="gastos" name="Gastos" fill="#fb7185" radius={[6, 6, 0, 0]} maxBarSize={28} />
              <Line dataKey="balance" name="Balance" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 3, fill: "#22d3ee" }} type="monotone" />
            </ComposedChart>
          </ResponsiveContainer>
        </Box>
      )}
      <SimpleGrid cols={{ base: 2, sm: 4 }} mt="md">
        {data.length > 0 && (
          <>
            <Box>
              <Text size="xs" c="dimmed">Ingreso promedio</Text>
              <Text fw={700} className="num">{dinero(data.reduce((s, d) => s + d.ingresos, 0) / data.length)}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Gasto promedio</Text>
              <Text fw={700} className="num">{dinero(promedioGasto)}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Ahorro acumulado</Text>
              <Text fw={700} className="num" c="cyan.3">{dinero(data.reduce((s, d) => s + d.balance, 0))}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Mejor mes cerrado</Text>
              <Text fw={700}>{mejorMes ? nombreMes(mejorMes.mes) : "—"}</Text>
            </Box>
          </>
        )}
      </SimpleGrid>
    </Seccion>
  )
}

function Comparativa() {
  const { data } = useComparativa()
  if (!data) return <Skeleton h={360} radius="lg" />
  const filas = data.categorias.slice(0, 8)
  return (
    <Seccion titulo={`Vs. ${nombreMes(data.mes_anterior)}`} className="fade-in fade-in-2" h="100%">
      <SimpleGrid cols={2} mb="lg">
        {[data.ingresos, data.gastos].map((x, i) => (
          <Box key={x.categoria} p="sm" style={{ borderRadius: 12, background: "rgba(148,163,184,.05)" }}>
            <Text size="xs" c="dimmed">{x.categoria}</Text>
            <Text fw={700}><Dinero valor={x.actual} /></Text>
            {x.variacion !== null && (
              <Badge
                size="sm"
                variant="light"
                mt={4}
                color={(i === 0 ? x.diferencia >= 0 : x.diferencia <= 0) ? "teal" : "red"}
                leftSection={x.diferencia >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              >
                {x.variacion > 0 ? "+" : ""}
                {x.variacion}%
              </Badge>
            )}
          </Box>
        ))}
      </SimpleGrid>
      {filas.length === 0 ? (
        <Vacio titulo="Sin datos para comparar" h={160} />
      ) : (
        <Stack gap={10}>
          {filas.map((c) => {
            const max = Math.max(...filas.map((f) => Math.max(f.actual, f.anterior)), 1)
            return (
              <Box key={c.categoria}>
                <Group justify="space-between" mb={4}>
                  <Text size="sm">{c.categoria}</Text>
                  <Text size="xs" fw={600} c={c.diferencia > 0 ? "red.4" : "teal.4"} className="num">
                    {c.diferencia > 0 ? "+" : ""}
                    {dinero(c.diferencia)}
                  </Text>
                </Group>
                <Stack gap={3}>
                  <Tooltip label={`Este mes: ${dinero(c.actual)}`} position="left">
                    <Progress value={(c.actual / max) * 100} color={c.color} size={7} radius="xl" />
                  </Tooltip>
                  <Tooltip label={`Mes anterior: ${dinero(c.anterior)}`} position="left">
                    <Progress value={(c.anterior / max) * 100} color="gray.7" size={4} radius="xl" />
                  </Tooltip>
                </Stack>
              </Box>
            )
          })}
        </Stack>
      )}
    </Seccion>
  )
}

function CalendarioCalor() {
  const { data = [] } = useDiario()
  const { mes } = useMes()
  const max = Math.max(...data.map((d) => d.gastos), 1)
  const offset = (dayjs(mes + "-01").day() + 6) % 7 // lunes primero
  const celdas = [...Array(offset).fill(null), ...data]
  const hoy = dayjs().format("YYYY-MM-DD")
  const diaMax = data.reduce((a, d) => (d.gastos > (a?.gastos ?? 0) ? d : a), null)
  return (
    <Seccion titulo="Calendario" className="fade-in fade-in-3" h="100%" extra={diaMax && <Tooltip label={`Tu día más caro: ${dinero(diaMax.gastos)}`}><Badge variant="light" color="pink" leftSection={<Flame size={11} />} style={{ flexShrink: 0 }}>Día {dayjs(diaMax.fecha).date()}</Badge></Tooltip>}>
      <Box style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <Text key={i} size="xs" c="dimmed" ta="center" fw={600}>
            {d}
          </Text>
        ))}
        {celdas.map((d, i) =>
          d === null ? (
            <Box key={`v${i}`} />
          ) : (
            <Tooltip key={d.fecha} label={`${dayjs(d.fecha).format("D MMM")}: ${dinero(d.gastos)} · ${d.movimientos} mov.`}>
              <Box
                style={{
                  aspectRatio: "1",
                  borderRadius: 8,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 11,
                  fontWeight: 600,
                  color: d.gastos / max > 0.5 ? "#fff" : "#94a3b8",
                  background: d.gastos ? `rgba(251,113,133,${0.12 + (d.gastos / max) * 0.78})` : d.fecha > hoy ? "transparent" : "rgba(148,163,184,.06)",
                  border: d.fecha === hoy ? "1.5px solid #22d3ee" : d.fecha > hoy ? "1px dashed rgba(148,163,184,.12)" : "none",
                }}
              >
                {dayjs(d.fecha).date()}
              </Box>
            </Tooltip>
          ),
        )}
      </Box>
      <Group gap={6} mt="md" justify="flex-end">
        <Text size="xs" c="dimmed">Menos</Text>
        {[0.15, 0.35, 0.55, 0.75, 0.9].map((o) => (
          <Box key={o} w={14} h={14} style={{ borderRadius: 4, background: `rgba(251,113,133,${o})` }} />
        ))}
        <Text size="xs" c="dimmed">Más</Text>
      </Group>
    </Seccion>
  )
}

function DiasSemana() {
  const { data = [] } = useDiasSemana()
  const mayor = data.reduce((a, d) => (d.promedio > (a?.promedio ?? 0) ? d : a), null)
  return (
    <Seccion titulo="¿Qué días gastas más?" className="fade-in fade-in-4" h="100%">
      <Box h={240}>
        <ResponsiveContainer>
          <RadarChart data={data} outerRadius="75%">
            <PolarGrid stroke="rgba(148,163,184,.15)" />
            <PolarAngleAxis dataKey="dia" tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <Radar dataKey="promedio" name="Promedio semanal" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.3} strokeWidth={2} />
            <RTooltip content={<TooltipGrafica />} />
          </RadarChart>
        </ResponsiveContainer>
      </Box>
      {mayor && mayor.promedio > 0 && (
        <Text size="sm" c="dimmed" ta="center">
          Los <b style={{ color: "#c4b5fd" }}>{mayor.dia}</b> gastas en promedio <b className="num">{dinero(mayor.promedio)}</b>
        </Text>
      )}
    </Seccion>
  )
}

function TopConceptos() {
  const { data = [] } = useTop()
  return (
    <Seccion titulo="¿En qué se va el dinero?" className="fade-in fade-in-2" h="100%">
      {data.length === 0 ? (
        <Vacio titulo="Sin gastos este mes" h={200} />
      ) : (
        <Box h={Math.max(220, data.length * 38)}>
          <ResponsiveContainer>
            <BarChart data={data} layout="vertical" margin={{ left: 0, right: 30 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="concepto" width={150} tickLine={false} axisLine={false} tick={{ fill: "#cbd5e1", fontSize: 12 }} />
              <RTooltip content={<TooltipGrafica />} />
              <Bar dataKey="total" name="Total" radius={[0, 6, 6, 0]} maxBarSize={18} label={{ position: "right", fill: "#94a3b8", fontSize: 11, formatter: dineroCorto }}>
                {data.map((_, i) => (
                  <Cell key={i} fill={`hsl(${190 + i * 14} 80% ${62 - i * 3}%)`} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Box>
      )}
    </Seccion>
  )
}

function PronosticoCard() {
  const { data: p } = usePronostico()
  const filas = useMemo(
    () =>
      p
        ? [
            ["Ingresos a la fecha", p.ingresos_a_la_fecha, "teal.3"],
            ["Ingresos fijos por llegar", p.ingresos_proyectados - p.ingresos_a_la_fecha, "teal.5"],
            ["Gastos a la fecha", -p.gastos_a_la_fecha, "pink.3"],
            ["Gasto variable estimado", -(p.gastos_proyectados - p.gastos_a_la_fecha - p.recurrentes_pendientes), "pink.5"],
            ["Pagos fijos pendientes", -p.recurrentes_pendientes, "pink.5"],
          ]
        : [],
    [p],
  )
  if (!p) return <Skeleton h={300} radius="lg" />
  return (
    <Seccion titulo="Pronóstico de cierre" className="fade-in fade-in-3" h="100%">
      <Stack gap="xs">
        {filas.map(([t, v, c]) => (
          <Group key={t} justify="space-between">
            <Text size="sm" c="dimmed">{t}</Text>
            <Text size="sm" fw={600} c={c} className="num">
              {v >= 0 ? "+" : "−"}
              {dinero(Math.abs(v))}
            </Text>
          </Group>
        ))}
        <Box my={4} style={{ borderTop: "1px dashed var(--sv-border-strong)" }} />
        <Group justify="space-between">
          <Text fw={700}>Balance estimado</Text>
          <Text fw={800} fz="xl" c={p.balance_proyectado >= 0 ? "cyan.3" : "red.4"}>
            <Dinero valor={p.balance_proyectado} />
          </Text>
        </Group>
        <Text size="xs" c="dimmed" mt="xs">
          Ritmo de gasto variable: {dinero(p.promedio_diario)} por día (mezcla tu mes actual con tu promedio de los últimos 3 meses).
        </Text>
      </Stack>
    </Seccion>
  )
}

export default function Analitica() {
  const { data: salud } = useSalud()
  const { mes } = useMes()
  return (
    <>
      <PageHeader titulo="Analítica" descripcion={`Tus patrones de dinero · ${nombreMes(mes)}`} icono={BarChart3}>
        <Badge size="lg" variant="light" leftSection={<CalendarRange size={13} />} styles={{ root: { textTransform: "none" } }}>
          {nombreMes(mes)}
        </Badge>
      </PageHeader>
      <Stack gap="lg">
        <Grid gutter="lg">
          <Grid.Col span={{ base: 12, lg: 8 }}>
            <Tendencia />
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 4 }}>
            <Seccion titulo="Salud financiera" className="fade-in fade-in-2" h="100%">
              <HealthGauge salud={salud} size={200} />
            </Seccion>
          </Grid.Col>
        </Grid>
        <Grid gutter="lg">
          <Grid.Col span={{ base: 12, md: 6, xl: 4 }}>
            <Comparativa />
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6, xl: 4 }}>
            <CalendarioCalor />
          </Grid.Col>
          <Grid.Col span={{ base: 12, xl: 4 }}>
            <PronosticoCard />
          </Grid.Col>
        </Grid>
        <Grid gutter="lg">
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <TopConceptos />
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 5 }}>
            <DiasSemana />
          </Grid.Col>
        </Grid>
      </Stack>
    </>
  )
}
