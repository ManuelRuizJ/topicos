import { useEffect, useRef, useState } from "react"
import { ActionIcon, Avatar, Badge, Box, Card, Grid, Group, ScrollArea, Stack, Text, Textarea, ThemeIcon, Timeline, UnstyledButton } from "@mantine/core"
import { Bot, History, Lock, Send, Sparkles, Trash2 } from "lucide-react"
import { useAuth } from "../context/app"
import { useHistorialConsejos } from "../hooks/data"
import { api } from "../lib/api"
import { dinero, haceCuanto, nombreMes } from "../lib/format"
import { PageHeader, Seccion } from "../components/ui"

const INICIALES = [
  "¿En qué gasto más este mes?",
  "¿Voy a terminar el mes en positivo?",
  "¿Cuánto me deben y quién?",
  "¿Cómo van mis metas de ahorro?",
  "¿Me estoy pasando de algún presupuesto?",
  "¿Cómo está mi salud financiera?",
]
const CLAVE = "solven_pro_chat"

function Burbuja({ m, iniciales }) {
  const yo = m.rol === "usuario"
  return (
    <Group align="flex-start" justify={yo ? "flex-end" : "flex-start"} wrap="nowrap" gap="sm" className="fade-in">
      {!yo && (
        <ThemeIcon size={34} radius="xl" variant="gradient" gradient={{ from: "cyan", to: "violet" }}>
          <Bot size={18} />
        </ThemeIcon>
      )}
      <Box maw="78%">
        <Box
          px="md"
          py="sm"
          style={{
            borderRadius: yo ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
            background: yo ? "linear-gradient(135deg, rgba(34,211,238,.22), rgba(129,140,248,.22))" : "rgba(148,163,184,.08)",
            border: `1px solid ${yo ? "rgba(34,211,238,.3)" : "var(--sv-border)"}`,
          }}
        >
          <Text size="sm" lh={1.6} style={{ whiteSpace: "pre-wrap" }}>
            {m.texto}
          </Text>
        </Box>
        {m.fuente && (
          <Text size="10px" c="dimmed" mt={4} ml={4}>
            {m.fuente === "gemini" ? "Respondido por Gemini" : "Respondido con reglas locales (modo sin IA)"}
          </Text>
        )}
      </Box>
      {yo && (
        <Avatar radius="xl" size={34} color="cyan">
          {iniciales}
        </Avatar>
      )}
    </Group>
  )
}

export default function Asistente() {
  const { usuario } = useAuth()
  const [mensajes, setMensajes] = useState(() => JSON.parse(sessionStorage.getItem(CLAVE) ?? "[]"))
  const [texto, setTexto] = useState("")
  const [pensando, setPensando] = useState(false)
  const [sugerencias, setSugerencias] = useState(INICIALES.slice(0, 4))
  const fin = useRef(null)
  const { data: historial = [] } = useHistorialConsejos()
  const iniciales = usuario?.nombre?.[0]?.toUpperCase()

  useEffect(() => {
    sessionStorage.setItem(CLAVE, JSON.stringify(mensajes.slice(-30)))
    fin.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensajes, pensando])

  const enviar = async (pregunta) => {
    const p = (pregunta ?? texto).trim()
    if (!p || pensando) return
    setTexto("")
    const previo = mensajes.map(({ rol, texto }) => ({ rol, texto }))
    setMensajes((m) => [...m, { rol: "usuario", texto: p }])
    setPensando(true)
    try {
      const r = await api.chat(p, previo.slice(-8))
      setMensajes((m) => [...m, { rol: "asistente", texto: r.respuesta, fuente: r.fuente }])
      setSugerencias(r.sugerencias)
    } catch (e) {
      setMensajes((m) => [...m, { rol: "asistente", texto: `No pude responder: ${e.message}` }])
    } finally {
      setPensando(false)
    }
  }

  return (
    <>
      <PageHeader titulo="Asistente financiero" descripcion="Pregúntale lo que quieras sobre tu dinero" icono={Bot}>
        {mensajes.length > 0 && (
          <ActionIcon variant="default" size="lg" onClick={() => setMensajes([])} aria-label="Borrar conversación">
            <Trash2 size={16} />
          </ActionIcon>
        )}
      </PageHeader>
      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Card className="glass fade-in" p={0} h="calc(100vh - 210px)" mih={520} style={{ display: "flex", flexDirection: "column" }}>
            <ScrollArea style={{ flex: 1 }} p="lg">
              {mensajes.length === 0 ? (
                <Stack align="center" justify="center" mih={380} gap="md" ta="center">
                  <ThemeIcon size={72} radius={24} variant="gradient" gradient={{ from: "cyan", to: "violet" }} className="glow">
                    <Sparkles size={34} />
                  </ThemeIcon>
                  <Text fz={22} fw={700} ff="heading">
                    Hola, {usuario?.nombre?.split(" ")[0]}. ¿Qué quieres saber?
                  </Text>
                  <Text c="dimmed" size="sm" maw={420}>
                    Respondo con tus números reales del mes: gastos, deudas, metas, presupuestos y proyección.
                  </Text>
                  <Group justify="center" gap="xs" maw={560} mt="sm">
                    {INICIALES.map((s) => (
                      <UnstyledButton key={s} onClick={() => enviar(s)}>
                        <Badge size="lg" variant="default" styles={{ root: { textTransform: "none", fontWeight: 500, cursor: "pointer", height: 34 } }}>
                          {s}
                        </Badge>
                      </UnstyledButton>
                    ))}
                  </Group>
                </Stack>
              ) : (
                <Stack gap="lg">
                  {mensajes.map((m, i) => (
                    <Burbuja key={i} m={m} iniciales={iniciales} />
                  ))}
                  {pensando && (
                    <Group gap="sm">
                      <ThemeIcon size={34} radius="xl" variant="gradient" gradient={{ from: "cyan", to: "violet" }}>
                        <Bot size={18} />
                      </ThemeIcon>
                      <Box px="md" py="sm" style={{ borderRadius: 18, background: "rgba(148,163,184,.08)" }}>
                        <div className="typing">
                          <span />
                          <span />
                          <span />
                        </div>
                      </Box>
                    </Group>
                  )}
                  <div ref={fin} />
                </Stack>
              )}
            </ScrollArea>
            <Box p="md" style={{ borderTop: "1px solid var(--sv-border)" }}>
              {mensajes.length > 0 && (
                <Group gap={6} mb="sm">
                  {sugerencias.map((s) => (
                    <UnstyledButton key={s} onClick={() => enviar(s)}>
                      <Badge variant="light" color="cyan" styles={{ root: { textTransform: "none", cursor: "pointer" } }}>
                        {s}
                      </Badge>
                    </UnstyledButton>
                  ))}
                </Group>
              )}
              <Group gap="sm" align="flex-end" wrap="nowrap">
                <Textarea
                  style={{ flex: 1 }}
                  placeholder="Escribe tu pregunta…"
                  autosize
                  minRows={1}
                  maxRows={4}
                  radius="lg"
                  value={texto}
                  maxLength={500}
                  onChange={(e) => setTexto(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      enviar()
                    }
                  }}
                />
                <ActionIcon size={42} radius="lg" variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={() => enviar()} loading={pensando} disabled={!texto.trim()}>
                  <Send size={18} />
                </ActionIcon>
              </Group>
              <Group gap={6} mt={8}>
                <Lock size={11} color="#64748b" />
                <Text size="10px" c="dimmed">
                  A la IA solo se envían totales y resúmenes del mes, nunca tu lista de movimientos.
                </Text>
              </Group>
            </Box>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Seccion titulo={<Group gap={8}><History size={16} color="#94a3b8" /><Text fw={600} size="sm" c="dimmed" tt="uppercase">Consejos anteriores</Text></Group>} className="fade-in fade-in-2">
            {historial.length === 0 ? (
              <Text size="sm" c="dimmed">
                Aún no hay consejos guardados. Se generan desde el panel.
              </Text>
            ) : (
              <Timeline bulletSize={22} lineWidth={2} color="cyan">
                {historial.slice(0, 6).map((h) => (
                  <Timeline.Item key={h.mes} bullet={<Sparkles size={11} />} title={<Text fw={600} size="sm">{nombreMes(h.mes)}</Text>}>
                    <Text size="xs" c="dimmed" lineClamp={4} mt={4}>
                      {h.contenido}
                    </Text>
                    <Group gap={6} mt={6}>
                      {h.meta_ahorro && (
                        <Badge size="xs" variant="light" color="teal">
                          Meta {dinero(h.meta_ahorro)}
                        </Badge>
                      )}
                      <Text size="10px" c="dimmed">
                        {haceCuanto(h.generado_en)}
                      </Text>
                    </Group>
                  </Timeline.Item>
                ))}
              </Timeline>
            )}
          </Seccion>
        </Grid.Col>
      </Grid>
    </>
  )
}
