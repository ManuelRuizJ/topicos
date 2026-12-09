import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  Anchor, Badge, Box, Button, Card, Center, Grid, Group, PasswordInput, Progress, SimpleGrid, Stack, Text,
  TextInput, ThemeIcon, Title,
} from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { ArrowRight, Bot, Gauge, PieChart, ShieldCheck, Sparkles, Target } from "lucide-react"
import { api } from "../lib/api"
import { useAuth } from "../context/app"
import { dinero } from "../lib/format"

const DEMO = [
  { frase: "Compré un café en $65", tipo: "Gasto", monto: 65, extra: "Comida", color: "#fb7185" },
  { frase: "Le presté 200 a Luis", tipo: "Deuda", monto: 200, extra: "Luis te debe", color: "#fbbf24" },
  { frase: "Me depositaron la beca de 2800", tipo: "Ingreso", monto: 2800, extra: "Beca", color: "#34d399" },
  { frase: "Ayer pagué 120 de Uber", tipo: "Gasto", monto: 120, extra: "Transporte · ayer", color: "#fb7185" },
]

function DemoEnVivo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % DEMO.length), 3600)
    return () => clearInterval(t)
  }, [])
  return <Tecleo key={i} actual={DEMO[i]} />
}

function Tecleo({ actual }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x >= actual.frase.length ? x : x + 1)), 45)
    return () => clearInterval(t)
  }, [actual.frase])
  const escrito = actual.frase.slice(0, n)
  const listo = n >= actual.frase.length

  return (
    <Stack gap="sm" maw={440}>
      <Card className="glass" radius="xl" p="md">
        <Group gap="sm" wrap="nowrap">
          <Sparkles size={18} color="#22d3ee" />
          <Text size="sm" style={{ flex: 1 }}>
            {escrito}
            <span style={{ opacity: listo ? 0 : 1, borderRight: "2px solid #22d3ee", marginLeft: 1 }} />
          </Text>
        </Group>
      </Card>
      <Card
        className="grad-border"
        radius="xl"
        p="md"
        style={{ opacity: listo ? 1 : 0.25, transform: listo ? "none" : "translateY(6px)", transition: "all 300ms ease" }}
      >
        <Group justify="space-between">
          <div>
            <Text size="xs" c="dimmed">
              {actual.tipo}
            </Text>
            <Text fz={26} fw={800} ff="heading" c={actual.color} className="num">
              {dinero(actual.monto)}
            </Text>
          </div>
          <Badge size="lg" variant="light" color="gray" styles={{ root: { textTransform: "none" } }}>
            {actual.extra}
          </Badge>
        </Group>
      </Card>
    </Stack>
  )
}

const BENEFICIOS = [
  { icono: Bot, titulo: "IA que entiende", texto: "Escribe como hablas; Gemini lo convierte en movimiento." },
  { icono: Gauge, titulo: "Salud financiera", texto: "Un puntaje de 0 a 100 con qué mejorar." },
  { icono: PieChart, titulo: "Presupuestos", texto: "Límites por categoría con proyección." },
  { icono: Target, titulo: "Metas", texto: "Ahorra para lo que quieres, con ritmo sugerido." },
]

function fuerza(c) {
  let p = 0
  if (c.length >= 8) p += 30
  if (c.length >= 12) p += 15
  if (/[A-Z]/.test(c)) p += 15
  if (/[0-9]/.test(c)) p += 20
  if (/[^A-Za-z0-9]/.test(c)) p += 20
  return Math.min(100, p)
}

export default function Auth() {
  const registro = useLocation().pathname === "/registro"
  const { entrar } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ nombre: "", correo: "", contrasena: "" })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.currentTarget.value }))
  const nivel = fuerza(f.contrasena)

  const enviar = async (e) => {
    e.preventDefault()
    setCargando(true)
    setError(null)
    try {
      if (registro) await api.registrar(f)
      const yo = await entrar(f.correo, f.contrasena)
      if (registro) {
        notifications.show({ title: `¡Bienvenido, ${yo.nombre.split(" ")[0]}!`, message: "Tu cuenta está lista.", color: "teal" })
      }
      navigate("/")
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }

  return (
    <Grid gutter={0} mih="100vh">
      <Grid.Col span={{ base: 12, md: 7 }} visibleFrom="md">
        <Stack h="100%" justify="space-between" p={56} style={{ borderRight: "1px solid var(--sv-border)" }}>
          <Group gap={10}>
            <img src="/favicon.svg" width={38} alt="" />
            <Text fw={800} ff="heading" fz={20} style={{ letterSpacing: "0.04em" }}>
              SOLVEN <span className="grad-text">Pro</span>
            </Text>
          </Group>
          <Stack gap={40}>
            <div>
              <Badge variant="light" color="cyan" size="lg" leftSection={<Sparkles size={13} />} mb="lg" styles={{ root: { textTransform: "none" } }}>
                Finanzas para estudiantes, con IA
              </Badge>
              <Title order={1} fz={54} lh={1.05} maw={620} style={{ letterSpacing: "-0.02em" }}>
                Escribe lo que gastas.
                <br />
                <span className="grad-text">SOLVEN hace el resto.</span>
              </Title>
              <Text c="dimmed" fz="lg" mt="lg" maw={520}>
                Registra en lenguaje natural, controla presupuestos y deudas, y recibe consejos basados en tus propios números.
              </Text>
            </div>
            <DemoEnVivo />
          </Stack>
          <SimpleGrid cols={4} spacing="lg">
            {BENEFICIOS.map((b) => (
              <Stack key={b.titulo} gap={6}>
                <ThemeIcon variant="light" color="cyan" radius="md">
                  <b.icono size={16} />
                </ThemeIcon>
                <Text size="sm" fw={600}>
                  {b.titulo}
                </Text>
                <Text size="xs" c="dimmed">
                  {b.texto}
                </Text>
              </Stack>
            ))}
          </SimpleGrid>
        </Stack>
      </Grid.Col>

      <Grid.Col span={{ base: 12, md: 5 }}>
        <Center h="100%" p="xl" mih="100vh">
          <Box w="100%" maw={400} className="fade-in">
            <Group gap={10} hiddenFrom="md" mb="xl">
              <img src="/favicon.svg" width={34} alt="" />
              <Text fw={800} ff="heading" fz={18}>
                SOLVEN <span className="grad-text">Pro</span>
              </Text>
            </Group>
            <Title order={2} fz={30}>
              {registro ? "Crea tu cuenta" : "Bienvenido de nuevo"}
            </Title>
            <Text c="dimmed" mt={6} mb="xl">
              {registro ? "Toma el control de tu dinero en 2 minutos." : "Entra para ver cómo van tus finanzas."}
            </Text>
            <form onSubmit={enviar}>
              <Stack gap="md">
                {registro && <TextInput label="Nombre" placeholder="Tu nombre" size="md" required minLength={2} value={f.nombre} onChange={set("nombre")} />}
                <TextInput label="Correo" placeholder="nombre@correo.com" type="email" size="md" required value={f.correo} onChange={set("correo")} autoComplete="email" />
                <div>
                  <PasswordInput
                    label="Contraseña"
                    placeholder={registro ? "Mínimo 8 caracteres" : "Tu contraseña"}
                    size="md"
                    required
                    minLength={registro ? 8 : 1}
                    value={f.contrasena}
                    onChange={set("contrasena")}
                    autoComplete={registro ? "new-password" : "current-password"}
                  />
                  {registro && f.contrasena && (
                    <Progress value={nivel} size={4} mt={8} color={nivel < 50 ? "red" : nivel < 80 ? "yellow" : "teal"} radius="xl" />
                  )}
                </div>
                {error && (
                  <Text size="sm" c="red.4">
                    {error}
                  </Text>
                )}
                <Button type="submit" size="md" loading={cargando} variant="gradient" gradient={{ from: "cyan", to: "violet" }} rightSection={<ArrowRight size={18} />} mt="xs">
                  {registro ? "Crear cuenta" : "Entrar"}
                </Button>
              </Stack>
            </form>
            <Text size="sm" c="dimmed" ta="center" mt="xl">
              {registro ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
              <Anchor component={Link} to={registro ? "/login" : "/registro"} fw={600}>
                {registro ? "Inicia sesión" : "Regístrate gratis"}
              </Anchor>
            </Text>
            <Group gap={6} justify="center" mt={40}>
              <ShieldCheck size={14} color="#64748b" />
              <Text size="xs" c="dimmed">
                Contraseñas con bcrypt · sesión con JWT · tus datos solo son tuyos
              </Text>
            </Group>
          </Box>
        </Center>
      </Grid.Col>
    </Grid>
  )
}
