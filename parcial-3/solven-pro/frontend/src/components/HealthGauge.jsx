import { Box, Group, Progress, Stack, Text, Tooltip } from "@mantine/core"
import { useNumeroAnimado } from "../hooks/useNumeroAnimado"

const COLOR_NIVEL = {
  crítico: "#f43f5e",
  "en riesgo": "#fb923c",
  estable: "#facc15",
  saludable: "#34d399",
  excelente: "#22d3ee",
}

function colorSalud(nivel) {
  return COLOR_NIVEL[nivel] ?? "#94a3b8"
}

export default function HealthGauge({ salud, size = 220, detalle = true }) {
  const puntaje = useNumeroAnimado(salud?.puntaje ?? 0, 1100)
  const color = colorSalud(salud?.nivel)
  const r = 80
  const largo = Math.PI * r // semicírculo
  const avance = (puntaje / 100) * largo

  return (
    <Stack gap="md" align="center">
      <Box pos="relative" w={size} h={size * 0.62}>
        <svg viewBox="0 0 200 120" width="100%" height="100%">
          <defs>
            <linearGradient id="gauge-grad" x1="0" x2="1">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="35%" stopColor="#fb923c" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="75%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
            <filter id="gauge-glow">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path d="M20 105 A80 80 0 0 1 180 105" fill="none" stroke="rgba(148,163,184,.12)" strokeWidth="14" strokeLinecap="round" />
          <path
            d="M20 105 A80 80 0 0 1 180 105"
            fill="none"
            stroke="url(#gauge-grad)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${avance} ${largo}`}
            filter="url(#gauge-glow)"
          />
          {[0, 25, 50, 75, 100].map((v) => {
            const a = Math.PI * (1 - v / 100)
            return (
              <line
                key={v}
                x1={100 + Math.cos(a) * 64}
                y1={105 - Math.sin(a) * 64}
                x2={100 + Math.cos(a) * 58}
                y2={105 - Math.sin(a) * 58}
                stroke="rgba(148,163,184,.35)"
                strokeWidth="1.5"
              />
            )
          })}
        </svg>
        <Stack gap={0} align="center" pos="absolute" bottom={0} left={0} right={0}>
          <Text fz={size * 0.2} fw={800} ff="heading" lh={1} className="num">
            {Math.round(puntaje)}
          </Text>
          <Text size="sm" fw={600} tt="capitalize" c={color}>
            {salud?.nivel ?? "—"}
          </Text>
        </Stack>
      </Box>
      {detalle && salud && (
        <Stack gap={10} w="100%">
          {salud.componentes.map((c) => (
            <Tooltip key={c.nombre} label={c.detalle} multiline w={260} position="left">
              <Box>
                <Group justify="space-between" mb={4}>
                  <Text size="xs" c="dimmed">
                    {c.nombre}
                  </Text>
                  <Text size="xs" fw={600} className="num">
                    {c.puntos.toFixed(0)}/{c.maximo}
                  </Text>
                </Group>
                <Progress value={(c.puntos / c.maximo) * 100} size="sm" radius="xl" color={c.puntos / c.maximo > 0.6 ? "teal" : c.puntos / c.maximo > 0.3 ? "yellow" : "red"} />
              </Box>
            </Tooltip>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
