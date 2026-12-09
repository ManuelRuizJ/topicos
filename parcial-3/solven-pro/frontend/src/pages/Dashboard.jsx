import { useMemo } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ActionIcon, Alert, Anchor, Badge, Box, Button, Grid, Group, Progress, RingProgress, SimpleGrid, Skeleton, Stack,
  Text, ThemeIcon, Title, Tooltip,
} from "@mantine/core"
import {
  Area, Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts"
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarClock, Database, HandCoins, Lightbulb, PiggyBank, RefreshCw,
  Scale, Sparkles, Target, TrendingUp, Wallet,
} from "lucide-react"
import { useAuth, useMes } from "../context/app"
import { useAccion, useCategoriasPorId, useComparativa, useConsejos, useDashboard, useDiario, useTendencia } from "../hooks/data"
import { api } from "../lib/api"
import { COLORES_TIPO, dayjs, dinero, dineroCorto, fechaLarga, mesActual, moverMes, nombreMes, saludo } from "../lib/format"
import { Icono } from "../lib/icons"
import QuickCapture from "../components/QuickCapture"
import HealthGauge from "../components/HealthGauge"
import { Dinero, IconoCategoria, Seccion, StatCard, TooltipGrafica, Vacio } from "../components/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useMediaQuery } from "@mantine/hooks"

function FlujoDelMes({ diario, anterior, presupuestoTotal, pronostico }) {
  const datos = useMemo(() => {
    if (!diario) return []
    const hoy = dayjs().format("YYYY-MM-DD")
    return diario.map((d, i) => ({
      ...d,
      dia: dayjs(d.fecha).date(),
      acumulado: d.fecha <= hoy ? d.acumulado_gastos : null,
      previo: anterior?.[Math.min(i, anterior.length - 1)]?.acumulado_gastos ?? null,
      ideal: presupuestoTotal ? (presupuestoTotal / diario.length) * dayjs(d.fecha).date() : null,
    }))
  }, [diario, anterior, presupuestoTotal])
  const proyeccion = pronostico?.gastos_proyectados

  return (
    <Box h={300}>
      <ResponsiveContainer>
        <ComposedChart data={datos} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="acum" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="dia" tickLine={false} axisLine={false} interval={4} />
          <YAxis yAxisId="a" tickLine={false} axisLine={false} tickFormatter={dineroCorto} width={70} />
          <YAxis yAxisId="b" orientation="right" hide domain={[0, (max) => Math.max(1, max) * 4]} />
          <RTooltip content={<TooltipGrafica formatoEtiqueta={(d) => `Día ${d}`} />} />
          <Bar yAxisId="b" dataKey="gastos" name="Gasto del día" fill="#fb7185" opacity={0.55} radius={[4, 4, 0, 0]} maxBarSize={10} />
          <Line yAxisId="a" type="monotone" dataKey="previo" name="Mes anterior" stroke="#64748b" strokeWidth={1.5} dot={false} />
          <Area yAxisId="a" type="monotone" dataKey="acumulado" name="Gasto acumulado" stroke="#22d3ee" strokeWidth={2.5} fill="url(#acum)" connectNulls={false} />
          {presupuestoTotal && <Line yAxisId="a" type="linear" dataKey="ideal" name="Ritmo del presupuesto" stroke="#a78bfa" strokeDasharray="5 5" dot={false} strokeWidth={1.5} />}
          {proyeccion > 0 && (
            <ReferenceLine yAxisId="a" y={proyeccion} stroke="#fbbf24" strokeDasharray="3 6" label={{ value: `Proyección ${dineroCorto(proyeccion)}`, fill: "#fbbf24", fontSize: 11, position: "insideTopRight" }} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </Box>
  )
}

function DonaCategorias({ categorias, total }) {
  if (!categorias?.length) return <Vacio icono={Wallet} titulo="Sin gastos este mes" h={240} />
  return (
    <Group align="center" gap="lg" wrap="nowrap">
      <Box w={150} h={150} pos="relative" style={{ flexShrink: 0 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={categorias} dataKey="total" nameKey="categoria" innerRadius={48} outerRadius={72} paddingAngle={2} stroke="none" cornerRadius={4}>
              {categorias.map((c) => (
                <Cell key={c.categoria} fill={c.color} />
              ))}
            </Pie>
            <RTooltip content={<TooltipGrafica />} />
          </PieChart>
        </ResponsiveContainer>
        <Stack gap={0} align="center" pos="absolute" top="50%" left="50%" style={{ transform: "translate(-50%,-50%)", pointerEvents: "none" }}>
          <Text size="xs" c="dimmed">
            Total
          </Text>
          <Text fw={800} className="num">
            {dineroCorto(total)}
          </Text>
        </Stack>
      </Box>
      <Stack gap={8} style={{ flex: 1, minWidth: 130 }}>
        {categorias.slice(0, 6).map((c) => (
          <Box key={c.categoria}>
            <Group justify="space-between" gap="xs" wrap="nowrap">
              <Group gap={8} wrap="nowrap" style={{ minWidth: 0 }}>
                <Box w={8} h={8} style={{ borderRadius: 2, background: c.color, flexShrink: 0 }} />
                <Text size="sm" truncate>
                  {c.categoria}
                </Text>
              </Group>
              <Text size="sm" fw={600} className="num">
                {dineroCorto(c.total)}
              </Text>
            </Group>
            <Progress value={(c.total / total) * 100} size={3} color={c.color} mt={4} radius="xl" />
          </Box>
        ))}
      </Stack>
    </Group>
  )
}

function TarjetaConsejos() {
  const { data, isLoading, isFetching } = useConsejos()
  const { mes } = useMes()
  const qc = useQueryClient()
  const regenerar = async () => {
    const nuevo = await api.consejos(mes, true)
    qc.setQueryData(["consejos", mes], nuevo)
  }
  return (
    <Seccion
      className="grad-border"
      titulo={
        <Group gap={8}>
          <ThemeIcon size={28} radius="md" variant="gradient" gradient={{ from: "cyan", to: "violet" }}>
            <Sparkles size={15} />
          </ThemeIcon>
          <Text fw={700}>Consejos de la IA</Text>
        </Group>
      }
      extra={
        <Tooltip label="Pedir nuevos consejos">
          <ActionIcon variant="subtle" color="gray" onClick={regenerar} loading={isFetching}>
            <RefreshCw size={15} />
          </ActionIcon>
        </Tooltip>
      }
    >
      {isLoading ? (
        <Stack gap={8}>
          <Skeleton h={12} />
          <Skeleton h={12} />
          <Skeleton h={12} w="70%" />
        </Stack>
      ) : (
        <Stack gap="md">
          <Text size="sm" lh={1.65} c="gray.3">
            {data?.contenido}
          </Text>
          {data?.meta_ahorro && (
            <Group gap="sm" p="sm" style={{ borderRadius: 12, background: "rgba(52,211,153,.08)", border: "1px solid rgba(52,211,153,.2)" }}>
              <PiggyBank size={20} color="#34d399" />
              <Text size="sm">
                Meta sugerida para el próximo mes:{" "}
                <Text span fw={700} c="teal.3" className="num">
                  {dinero(data.meta_ahorro)}
                </Text>
              </Text>
            </Group>
          )}
          <Anchor component={Link} to="/asistente" size="sm" fw={600}>
            Hazle una pregunta al asistente →
          </Anchor>
        </Stack>
      )}
    </Seccion>
  )
}

function Recientes({ movimientos }) {
  const porId = useCategoriasPorId()
  if (!movimientos?.length) return <Vacio icono={Wallet} titulo="Aún no hay movimientos" texto="Escribe tu primer movimiento arriba." h={200} />
  return (
    <Stack gap={4}>
      {movimientos.map((m) => {
        const c = porId[m.categoria_id]
        const signo = m.tipo === "ingreso" ? "+" : m.tipo === "gasto" ? "−" : ""
        return (
          <Group key={m.id} justify="space-between" wrap="nowrap" py={8} px={6} className="row-hover" style={{ borderRadius: 10 }}>
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              <IconoCategoria categoria={c} tipo={m.tipo} size={36} />
              <Box style={{ minWidth: 0 }}>
                <Text size="sm" fw={500} truncate>
                  {m.descripcion}
                </Text>
                <Text size="xs" c="dimmed">
                  {m.tipo === "deuda" ? (m.direccion_deuda === "me_deben" ? `${m.contraparte} te debe` : `Le debes a ${m.contraparte}`) : c?.nombre ?? "Sin categoría"} · {fechaLarga(m.fecha)}
                </Text>
              </Box>
            </Group>
            <Text size="sm" fw={700} c={COLORES_TIPO[m.tipo]} className="num" style={{ whiteSpace: "nowrap", textDecoration: m.saldada ? "line-through" : "none", opacity: m.saldada ? 0.5 : 1 }}>
              {signo}
              {dinero(m.monto)}
            </Text>
          </Group>
        )
      })}
    </Stack>
  )
}

export default function Dashboard() {
  const { usuario } = useAuth()
  const { mes } = useMes()
  const navigate = useNavigate()
  const movil = useMediaQuery("(max-width: 36em)")
  const { data, isLoading } = useDashboard()
  const { data: tendencia } = useTendencia(6)
  const { data: diario } = useDiario()
  const { data: diarioPrevio } = useQuery({ queryKey: ["diario", moverMes(mes, -1)], queryFn: () => api.diario(moverMes(mes, -1)) })
  const { data: comp } = useComparativa()
  const demo = useAccion(api.cargarDemo, { exito: "¡Listo! Cargamos 4 meses de ejemplo" })

  if (isLoading || !data) {
    return (
      <Stack>
        <Skeleton h={90} radius="lg" />
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} h={140} radius="lg" />
          ))}
        </SimpleGrid>
        <Skeleton h={360} radius="lg" />
      </Stack>
    )
  }

  const { metricas: m, salud, pronostico: p, alertas, recientes, metas, presupuestos } = data
  const vacio = m.ingresos === 0 && m.gastos === 0 && !recientes.length
  const tasa = m.ingresos > 0 ? (m.balance / m.ingresos) * 100 : 0
  const ahorradoMetas = metas.reduce((s, x) => s + x.ahorrado, 0)
  const objetivoMetas = metas.reduce((s, x) => s + x.objetivo, 0)

  return (
    <Stack gap="lg">
      <Box className="fade-in" pos="relative" style={{ zIndex: 20 }}>
        <Group justify="space-between" align="flex-end" mb="md" wrap="wrap">
          <div>
            <Text c="dimmed" size="sm">
              {saludo()}, {usuario?.nombre?.split(" ")[0]} 👋
            </Text>
            <Title order={2} fz={28}>
              {mes === mesActual() ? "Así va tu mes" : nombreMes(mes)}
            </Title>
          </div>
          {p.dias_transcurridos > 0 && p.dias_transcurridos < p.dias_del_mes && (
            <Group gap="xs">
              <CalendarClock size={16} color="#64748b" />
              <Text size="sm" c="dimmed">
                Día {p.dias_transcurridos} de {p.dias_del_mes}
              </Text>
              <Progress value={(p.dias_transcurridos / p.dias_del_mes) * 100} w={100} size="sm" radius="xl" />
            </Group>
          )}
        </Group>
        <QuickCapture compacto={movil} />
      </Box>

      {vacio && (
        <Alert variant="light" color="cyan" radius="lg" icon={<Database size={18} />} title="Tu cuenta está vacía" className="fade-in">
          <Group justify="space-between" wrap="wrap">
            <Text size="sm">Escribe tu primer movimiento arriba o carga 4 meses de datos de ejemplo para explorar todo.</Text>
            <Button size="xs" variant="light" loading={demo.isPending} onClick={() => demo.mutate()}>
              Cargar datos de ejemplo
            </Button>
          </Group>
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
        <StatCard className="fade-in fade-in-1" etiqueta="Ingresos" valor={m.ingresos} icono={ArrowDownLeft} color="teal" variacion={comp?.ingresos.variacion} serie={tendencia} clave="ingresos" subtitulo="vs. mes anterior" />
        <StatCard className="fade-in fade-in-2" etiqueta="Gastos" valor={m.gastos} icono={ArrowUpRight} color="pink" variacion={comp?.gastos.variacion} invertir serie={tendencia} clave="gastos" subtitulo="vs. mes anterior" />
        <StatCard
          className="fade-in fade-in-3"
          etiqueta="Balance"
          valor={m.balance}
          icono={Scale}
          color={m.balance >= 0 ? "cyan" : "red"}
          serie={tendencia}
          clave="balance"
          subtitulo={m.ingresos > 0 ? `Ahorras el ${tasa.toFixed(0)}%` : undefined}
        />
        <StatCard
          className="fade-in fade-in-4"
          etiqueta="Proyección de cierre"
          valor={p.balance_proyectado}
          icono={TrendingUp}
          color={p.balance_proyectado >= 0 ? "violet" : "orange"}
          subtitulo={`Gasto estimado ${dineroCorto(p.gastos_proyectados)}`}
        />
      </SimpleGrid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Seccion
            className="fade-in fade-in-2"
            titulo="Flujo del mes"
            h="100%"
            extra={
              <Group gap="md" visibleFrom="sm">
                {[["#22d3ee", "Este mes"], ["#64748b", "Mes anterior"], ["#fb7185", "Gasto diario"], ["#a78bfa", "Presupuesto"]].map(([c, t]) => (
                  <Group gap={6} key={t}>
                    <Box w={10} h={3} style={{ background: c, borderRadius: 2 }} />
                    <Text size="xs" c="dimmed">
                      {t}
                    </Text>
                  </Group>
                ))}
              </Group>
            }
          >
            <FlujoDelMes diario={diario} anterior={diarioPrevio} presupuestoTotal={p.presupuesto_total} pronostico={p} />
            <SimpleGrid cols={{ base: 2, sm: 4 }} mt="md">
              {[
                ["Promedio diario", p.promedio_diario],
                ["Fijos pendientes", p.recurrentes_pendientes],
                ["Te deben", m.deudas.me_deben],
                ["Debes", m.deudas.debo],
              ].map(([t, v]) => (
                <Box key={t} p="sm" style={{ borderRadius: 12, background: "rgba(148,163,184,.05)" }}>
                  <Text size="xs" c="dimmed">
                    {t}
                  </Text>
                  <Text fw={700}>
                    <Dinero valor={v} />
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          </Seccion>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Seccion className="fade-in fade-in-3" titulo="Salud financiera" h="100%" extra={<Anchor component={Link} to="/analitica" size="xs">Detalle</Anchor>}>
            <HealthGauge salud={salud} />
          </Seccion>
        </Grid.Col>
      </Grid>

      {alertas.length > 0 && (
        <SimpleGrid cols={{ base: 1, md: Math.min(3, alertas.length) }} className="fade-in">
          {alertas.slice(0, 3).map((a, i) => {
            const color = a.severidad === "peligro" ? "#f43f5e" : a.severidad === "aviso" ? "#fbbf24" : "#22d3ee"
            return (
              <Group
                key={i}
                wrap="nowrap"
                gap="md"
                p="md"
                className="glass card-hover"
                style={{ borderRadius: 16, cursor: "pointer", borderLeft: `3px solid ${color}` }}
                onClick={() => navigate(a.enlace)}
              >
                <ThemeIcon size={36} radius="md" variant="light" style={{ background: `${color}1f`, color }}>
                  <AlertTriangle size={18} />
                </ThemeIcon>
                <Box style={{ minWidth: 0 }}>
                  <Text size="sm" fw={600} truncate>
                    {a.titulo}
                  </Text>
                  <Text size="xs" c="dimmed" lineClamp={1}>
                    {a.detalle}
                  </Text>
                </Box>
              </Group>
            )
          })}
        </SimpleGrid>
      )}

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, md: 6, xl: 4 }}>
          <Seccion titulo="Gastos por categoría" h="100%" className="fade-in fade-in-1">
            <DonaCategorias categorias={m.gastos_por_categoria} total={m.gastos} />
          </Seccion>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6, xl: 4 }}>
          <TarjetaConsejos />
        </Grid.Col>
        <Grid.Col span={{ base: 12, xl: 4 }}>
          <Seccion titulo="Presupuestos" h="100%" className="fade-in fade-in-3" extra={<Anchor component={Link} to="/presupuestos" size="xs">Ver todos</Anchor>}>
            {presupuestos.length === 0 ? (
              <Vacio icono={Target} titulo="Sin presupuestos" texto="Define límites por categoría." h={180}>
                <Button size="xs" variant="light" component={Link} to="/presupuestos?nuevo=1">
                  Crear presupuesto
                </Button>
              </Vacio>
            ) : (
              <Stack gap="md">
                {presupuestos.slice(0, 5).map((b) => (
                  <Box key={b.id}>
                    <Group justify="space-between" mb={6} wrap="nowrap">
                      <Group gap={8} wrap="nowrap">
                        <Icono nombre={b.icono} size={15} color={b.color} />
                        <Text size="sm">{b.categoria}</Text>
                      </Group>
                      <Text size="xs" c="dimmed" className="num">
                        {dineroCorto(b.gastado)} / {dineroCorto(b.limite)}
                      </Text>
                    </Group>
                    <Progress
                      value={Math.min(100, b.porcentaje)}
                      color={b.estado === "excedido" ? "red" : b.estado === "alerta" ? "yellow" : "teal"}
                      size="md"
                      radius="xl"
                      striped={b.estado === "excedido"}
                      animated={b.estado === "excedido"}
                    />
                  </Box>
                ))}
              </Stack>
            )}
          </Seccion>
        </Grid.Col>
      </Grid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Seccion titulo="Últimos movimientos" extra={<Anchor component={Link} to="/movimientos" size="xs">Ver todos</Anchor>} className="fade-in">
            <Recientes movimientos={recientes} />
          </Seccion>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Seccion
            titulo="Metas de ahorro"
            className="fade-in"
            extra={
              objetivoMetas > 0 && (
                <Badge variant="light" color="violet">
                  {dineroCorto(ahorradoMetas)} de {dineroCorto(objetivoMetas)}
                </Badge>
              )
            }
          >
            {metas.length === 0 ? (
              <Vacio icono={PiggyBank} titulo="Sin metas todavía" texto="¿Una laptop? ¿Un viaje? Empieza a ahorrar con meta." h={200}>
                <Button size="xs" variant="light" component={Link} to="/metas?nueva=1">
                  Crear meta
                </Button>
              </Vacio>
            ) : (
              <Stack gap="sm">
                {metas.slice(0, 4).map((g) => (
                  <Group key={g.id} wrap="nowrap" gap="md" p={6} className="row-hover" style={{ borderRadius: 12, cursor: "pointer" }} onClick={() => navigate("/metas")}>
                    <RingProgress
                      size={58}
                      thickness={6}
                      roundCaps
                      sections={[{ value: g.porcentaje, color: g.color }]}
                      label={
                        <Text ta="center" size="10px" fw={700}>
                          {g.porcentaje.toFixed(0)}%
                        </Text>
                      }
                    />
                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <Group justify="space-between" wrap="nowrap">
                        <Text size="sm" fw={600} truncate>
                          {g.nombre}
                        </Text>
                        {g.completada && (
                          <Badge size="xs" color="teal">
                            ¡Lograda!
                          </Badge>
                        )}
                      </Group>
                      <Text size="xs" c="dimmed" className="num">
                        {dinero(g.ahorrado)} de {dinero(g.objetivo)}
                        {g.dias_restantes !== null && g.dias_restantes >= 0 && ` · ${g.dias_restantes} días`}
                      </Text>
                    </Box>
                    <Icono nombre={g.icono} size={18} color={g.color} />
                  </Group>
                ))}
              </Stack>
            )}
          </Seccion>
        </Grid.Col>
      </Grid>

      <Group justify="center" gap={6} pb="md">
        <HandCoins size={13} color="#475569" />
        <Text size="xs" c="dark.3">
          Atajos: <b>N</b> nuevo movimiento · <b>Ctrl K</b> buscar · <b>G</b> + letra para navegar
        </Text>
        <Lightbulb size={13} color="#475569" />
      </Group>
    </Stack>
  )
}
