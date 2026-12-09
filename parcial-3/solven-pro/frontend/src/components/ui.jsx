import { useNumeroAnimado } from "../hooks/useNumeroAnimado"
import { Badge, Box, Card, Center, Group, Paper, Stack, Text, ThemeIcon, Title } from "@mantine/core"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import { COLORES_TIPO, ETIQUETA_TIPO, dinero } from "../lib/format"
import { Icono } from "../lib/icons"

export function Dinero({ valor, animado = true, signo = false, ...props }) {
  const animadoValor = useNumeroAnimado(Number(valor) || 0)
  const v = animado ? animadoValor : Number(valor) || 0
  const texto = dinero(Math.abs(v))
  const prefijo = v < 0 ? "−" : signo && v > 0 ? "+" : ""
  return (
    <Text component="span" className="num" inherit {...props}>
      {prefijo}
      {texto}
    </Text>
  )
}

export function PageHeader({ titulo, descripcion, icono: IconoC, children }) {
  return (
    <Group justify="space-between" align="flex-end" mb="lg" wrap="wrap" gap="md" className="fade-in">
      <Group gap="md" align="center" wrap="nowrap">
        {IconoC && (
          <ThemeIcon size={44} radius="md" variant="light" color="cyan">
            <IconoC size={22} />
          </ThemeIcon>
        )}
        <div>
          <Title order={2} fz={26} lh={1.15}>
            {titulo}
          </Title>
          {descripcion && (
            <Text c="dimmed" size="sm" mt={4}>
              {descripcion}
            </Text>
          )}
        </div>
      </Group>
      {children && <Group gap="xs">{children}</Group>}
    </Group>
  )
}

export function Seccion({ titulo, extra, children, className = "", p = "lg", ...props }) {
  return (
    <Card className={`glass ${className}`} p={p} {...props}>
      {(titulo || extra) && (
        <Group justify="space-between" mb="md" wrap="nowrap">
          {typeof titulo === "string" ? (
            <Text fw={600} size="sm" tt="uppercase" c="dimmed" style={{ letterSpacing: "0.06em" }}>
              {titulo}
            </Text>
          ) : (
            titulo
          )}
          {extra}
        </Group>
      )}
      {children}
    </Card>
  )
}

export function StatCard({ etiqueta, valor, icono: IconoC, color = "cyan", variacion, invertir, serie, clave, subtitulo, className = "" }) {
  const sube = variacion > 0
  const bueno = invertir ? !sube : sube
  return (
    <Card className={`glass card-hover ${className}`} p="lg" style={{ overflow: "hidden" }}>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Stack gap={6}>
          <Text size="xs" c="dimmed" fw={600} tt="uppercase" style={{ letterSpacing: "0.07em" }}>
            {etiqueta}
          </Text>
          <Text fz={26} fw={700} ff="heading" lh={1.1}>
            <Dinero valor={valor} />
          </Text>
          <Group gap={6} mih={20}>
            {variacion !== undefined && variacion !== null && (
              <Badge
                size="sm"
                variant="light"
                color={bueno ? "teal" : "red"}
                leftSection={sube ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              >
                {Math.abs(variacion).toFixed(0)}%
              </Badge>
            )}
            {subtitulo && (
              <Text size="xs" c="dimmed">
                {subtitulo}
              </Text>
            )}
          </Group>
        </Stack>
        {IconoC && (
          <ThemeIcon size={40} radius="md" variant="light" color={color}>
            <IconoC size={20} />
          </ThemeIcon>
        )}
      </Group>
      {serie?.length > 1 && (
        <Box h={46} mt="sm" mx={-20} mb={-20}>
          <ResponsiveContainer>
            <AreaChart data={serie}>
              <defs>
                <linearGradient id={`sp-${clave}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={`var(--mantine-color-${color}-4)`} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={`var(--mantine-color-${color}-4)`} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey={clave}
                stroke={`var(--mantine-color-${color}-4)`}
                strokeWidth={2}
                fill={`url(#sp-${clave})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      )}
    </Card>
  )
}

export function Vacio({ icono: IconoC, titulo, texto, children, h = 220 }) {
  return (
    <Center mih={h}>
      <Stack align="center" gap="xs" maw={360} ta="center">
        {IconoC && (
          <ThemeIcon size={56} radius="xl" variant="light" color="gray">
            <IconoC size={26} />
          </ThemeIcon>
        )}
        <Text fw={600} mt={4}>
          {titulo}
        </Text>
        {texto && (
          <Text size="sm" c="dimmed">
            {texto}
          </Text>
        )}
        {children}
      </Stack>
    </Center>
  )
}

export function TooltipGrafica({ active, payload, label, formatoEtiqueta }) {
  if (!active || !payload?.length) return null
  return (
    <Paper p="sm" radius="md" className="glass" style={{ minWidth: 160 }}>
      {label !== undefined && (
        <Text size="xs" c="dimmed" mb={6} fw={600}>
          {formatoEtiqueta ? formatoEtiqueta(label) : label}
        </Text>
      )}
      <Stack gap={4}>
        {payload.map((p) => (
          <Group key={p.dataKey ?? p.name} justify="space-between" gap="lg" wrap="nowrap">
            <Group gap={6} wrap="nowrap">
              <Box w={8} h={8} style={{ borderRadius: 2, background: p.color || p.payload?.color || p.fill }} />
              <Text size="xs" c="dimmed">
                {p.name}
              </Text>
            </Group>
            <Text size="xs" fw={600} className="num">
              {typeof p.value === "number" ? dinero(p.value) : p.value}
            </Text>
          </Group>
        ))}
      </Stack>
    </Paper>
  )
}

export function CategoriaChip({ categoria, size = "sm" }) {
  if (!categoria)
    return (
      <Badge variant="outline" color="gray" size={size}>
        Sin categoría
      </Badge>
    )
  return (
    <Badge
      size={size}
      variant="light"
      leftSection={<Icono nombre={categoria.icono} size={12} />}
      styles={{ root: { background: `${categoria.color}1f`, color: categoria.color, textTransform: "none" } }}
    >
      {categoria.nombre}
    </Badge>
  )
}

export function IconoCategoria({ categoria, tipo, size = 38 }) {
  const color = categoria?.color ?? COLORES_TIPO[tipo] ?? "#94a3b8"
  const nombre = categoria?.icono ?? (tipo === "deuda" ? "coins" : tipo === "ingreso" ? "wallet" : "tag")
  return (
    <Center
      w={size}
      h={size}
      style={{ borderRadius: 12, background: `${color}1c`, color, flexShrink: 0, border: `1px solid ${color}33` }}
    >
      <Icono nombre={nombre} size={size * 0.47} />
    </Center>
  )
}

export function TipoBadge({ tipo }) {
  const colores = { ingreso: "teal", gasto: "pink", deuda: "yellow" }
  return (
    <Badge size="xs" variant="dot" color={colores[tipo]}>
      {ETIQUETA_TIPO[tipo]}
    </Badge>
  )
}

export function Kpi({ etiqueta, valor, color, children }) {
  return (
    <Stack gap={2}>
      <Text size="xs" c="dimmed">
        {etiqueta}
      </Text>
      <Text fw={700} c={color} className="num">
        {children ?? valor}
      </Text>
    </Stack>
  )
}
