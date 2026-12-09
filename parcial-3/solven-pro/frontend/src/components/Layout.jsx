import { Suspense, useState } from "react"
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  ActionIcon, AppShell, Avatar, Badge, Box, Burger, Button, Center, Divider, Group, Indicator, Kbd, Loader, Menu, Popover,
  ScrollArea, Stack, Text, ThemeIcon, Tooltip, UnstyledButton,
} from "@mantine/core"
import { MonthPickerInput } from "@mantine/dates"
import { useDisclosure, useHotkeys } from "@mantine/hooks"
import { Spotlight, spotlight } from "@mantine/spotlight"
import { modals } from "@mantine/modals"
import {
  AlertTriangle, ArrowLeftRight, BarChart3, Bell, Bot, ChevronLeft, ChevronRight, CircleCheck, Database, HandCoins,
  Info, LayoutDashboard, LogOut, PieChart, Plus, Repeat, Search, Settings, Sparkles, Tags, Target,
} from "lucide-react"
import { useAuth, useMes } from "../context/app"
import { useAccion, useAlertas } from "../hooks/data"
import { api } from "../lib/api"
import { dayjs, mesActual, moverMes, nombreMes } from "../lib/format"
import TransactionModal from "./TransactionModal"

const SECCIONES = [
  {
    grupo: "General",
    items: [
      { to: "/", label: "Panel", icono: LayoutDashboard, atajo: "G D" },
      { to: "/movimientos", label: "Movimientos", icono: ArrowLeftRight, atajo: "G M" },
      { to: "/analitica", label: "Analítica", icono: BarChart3, atajo: "G A" },
      { to: "/asistente", label: "Asistente IA", icono: Bot, atajo: "G I", nuevo: true },
    ],
  },
  {
    grupo: "Planeación",
    items: [
      { to: "/presupuestos", label: "Presupuestos", icono: PieChart, atajo: "G P" },
      { to: "/metas", label: "Metas de ahorro", icono: Target, atajo: "G S" },
      { to: "/recurrentes", label: "Recurrentes", icono: Repeat, atajo: "G R" },
      { to: "/deudas", label: "Deudas", icono: HandCoins, atajo: "G U" },
    ],
  },
  {
    grupo: "Cuenta",
    items: [
      { to: "/categorias", label: "Categorías", icono: Tags },
      { to: "/ajustes", label: "Ajustes", icono: Settings },
    ],
  },
]

const ICONO_ALERTA = { peligro: AlertTriangle, aviso: AlertTriangle, info: Info }
const COLOR_ALERTA = { peligro: "red", aviso: "yellow", info: "cyan" }

function Logo() {
  return (
    <Group gap={10} wrap="nowrap">
      <img src="/favicon.svg" width={34} height={34} alt="" />
      <div>
        <Text fw={800} ff="heading" fz={18} lh={1} style={{ letterSpacing: "0.04em" }}>
          SOLVEN <span className="grad-text">Pro</span>
        </Text>
        <Text size="10px" c="dimmed" tt="uppercase" style={{ letterSpacing: "0.18em" }} mt={3}>
          finanzas inteligentes
        </Text>
      </div>
    </Group>
  )
}

function SelectorMes() {
  const { mes, setMes } = useMes()
  const esActual = mes === mesActual()
  return (
    <Group gap={4} wrap="nowrap">
      <ActionIcon variant="subtle" color="gray" onClick={() => setMes(moverMes(mes, -1))} aria-label="Mes anterior">
        <ChevronLeft size={18} />
      </ActionIcon>
      <MonthPickerInput
        value={mes + "-01"}
        onChange={(v) => v && setMes(dayjs(v).format("YYYY-MM"))}
        valueFormatter={({ date }) => (date ? nombreMes(dayjs(date).format("YYYY-MM")) : "")}
        variant="unstyled"
        w={150}
        styles={{ input: { textAlign: "center", fontWeight: 600 } }}
        locale="es"
      />
      <ActionIcon variant="subtle" color="gray" onClick={() => setMes(moverMes(mes, 1))} aria-label="Mes siguiente">
        <ChevronRight size={18} />
      </ActionIcon>
      {!esActual && (
        <Button size="compact-xs" variant="light" onClick={() => setMes(mesActual())}>
          Hoy
        </Button>
      )}
    </Group>
  )
}

function Alertas() {
  const { data: alertas = [] } = useAlertas()
  const navigate = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const graves = alertas.filter((a) => a.severidad !== "info").length
  return (
    <Popover width={360} position="bottom-end" shadow="xl" opened={abierto} onChange={setAbierto} radius="lg">
      <Popover.Target>
        <Indicator disabled={!alertas.length} label={alertas.length} size={16} color={graves ? "red" : "cyan"} offset={4}>
          <ActionIcon variant="subtle" color="gray" size="lg" onClick={() => setAbierto((o) => !o)} aria-label="Alertas">
            <Bell size={19} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown p={0} className="glass">
        <Group justify="space-between" p="md" pb="xs">
          <Text fw={700}>Alertas</Text>
          <Badge variant="light">{alertas.length}</Badge>
        </Group>
        <ScrollArea.Autosize mah={380}>
          {alertas.length === 0 ? (
            <Stack align="center" p="xl" gap={6}>
              <CircleCheck color="#34d399" />
              <Text size="sm" c="dimmed">
                Todo en orden por ahora
              </Text>
            </Stack>
          ) : (
            <Stack gap={0} pb="xs">
              {alertas.map((a, i) => {
                const I = ICONO_ALERTA[a.severidad]
                return (
                  <UnstyledButton
                    key={i}
                    className="row-hover"
                    px="md"
                    py="sm"
                    onClick={() => {
                      setAbierto(false)
                      navigate(a.enlace)
                    }}
                  >
                    <Group gap="sm" wrap="nowrap" align="flex-start">
                      <ThemeIcon size={30} radius="md" variant="light" color={COLOR_ALERTA[a.severidad]}>
                        <I size={15} />
                      </ThemeIcon>
                      <div>
                        <Text size="sm" fw={600}>
                          {a.titulo}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {a.detalle}
                        </Text>
                      </div>
                    </Group>
                  </UnstyledButton>
                )
              })}
            </Stack>
          )}
        </ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  )
}

export default function Layout() {
  const [abierto, { toggle, close }] = useDisclosure()
  const [nuevo, setNuevo] = useState(false)
  const { usuario, salir } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const demo = useAccion(api.cargarDemo, { exito: "Datos de ejemplo cargados", invalidar: undefined })

  const ir = (to) => () => navigate(to)
  useHotkeys([
    ["n", () => setNuevo(true)],
    ["g+d", ir("/")],
    ["g+m", ir("/movimientos")],
    ["g+a", ir("/analitica")],
    ["g+i", ir("/asistente")],
    ["g+p", ir("/presupuestos")],
    ["g+s", ir("/metas")],
    ["g+r", ir("/recurrentes")],
    ["g+u", ir("/deudas")],
  ])

  const acciones = [
    {
      group: "Crear",
      actions: [
        { id: "nuevo", label: "Nuevo movimiento", description: "Registrar un gasto, ingreso o deuda", leftSection: <Plus size={18} />, onClick: () => setNuevo(true) },
        { id: "ia", label: "Preguntarle al asistente", description: "¿En qué gasto más? ¿Cuánto me deben?", leftSection: <Sparkles size={18} />, onClick: ir("/asistente") },
        { id: "meta", label: "Nueva meta de ahorro", leftSection: <Target size={18} />, onClick: () => navigate("/metas?nueva=1") },
        { id: "presupuesto", label: "Nuevo presupuesto", leftSection: <PieChart size={18} />, onClick: () => navigate("/presupuestos?nuevo=1") },
      ],
    },
    {
      group: "Ir a",
      actions: SECCIONES.flatMap((s) =>
        s.items.map((i) => ({ id: i.to, label: i.label, description: i.atajo ? `Atajo: ${i.atajo}` : undefined, leftSection: <i.icono size={18} />, onClick: ir(i.to) })),
      ),
    },
    {
      group: "Cuenta",
      actions: [
        {
          id: "demo",
          label: "Cargar datos de ejemplo",
          description: "Reemplaza tus datos por 4 meses de ejemplo",
          leftSection: <Database size={18} />,
          onClick: () =>
            modals.openConfirmModal({
              title: "¿Cargar datos de ejemplo?",
              children: <Text size="sm">Se borrarán tus movimientos, metas, presupuestos y recurrentes actuales.</Text>,
              labels: { confirm: "Cargar", cancel: "Cancelar" },
              confirmProps: { color: "orange" },
              onConfirm: () => demo.mutate(),
            }),
        },
        { id: "salir", label: "Cerrar sesión", leftSection: <LogOut size={18} />, onClick: salir },
      ],
    },
  ]

  const iniciales = usuario?.nombre?.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{ width: 260, breakpoint: "md", collapsed: { mobile: !abierto } }}
      padding={{ base: "md", md: "xl" }}
      styles={{
        main: { background: "transparent" },
        header: { background: "rgba(7,11,20,.72)", backdropFilter: "blur(14px)", borderColor: "var(--sv-border)" },
        navbar: { background: "rgba(9,14,25,.85)", backdropFilter: "blur(14px)", borderColor: "var(--sv-border)" },
      }}
    >
      <AppShell.Header px="md">
        <Group h="100%" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={abierto} onClick={toggle} hiddenFrom="md" size="sm" />
            <Box w={{ base: "auto", md: 236 }}>
              <Logo />
            </Box>
            <Box visibleFrom="md">
              <SelectorMes />
            </Box>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <Button
              variant="default"
              leftSection={<Search size={15} />}
              rightSection={<Kbd size="xs">Ctrl K</Kbd>}
              onClick={spotlight.open}
              visibleFrom="sm"
              c="dimmed"
              fw={400}
              w={240}
              justify="space-between"
              styles={{ inner: { justifyContent: "space-between" } }}
            >
              Buscar o ejecutar…
            </Button>
            <ActionIcon variant="subtle" color="gray" size="lg" hiddenFrom="sm" onClick={spotlight.open}>
              <Search size={19} />
            </ActionIcon>
            <Alertas />
            <Tooltip label="Nuevo movimiento (N)">
              <Button leftSection={<Plus size={16} />} variant="gradient" gradient={{ from: "cyan", to: "violet" }} onClick={() => setNuevo(true)} visibleFrom="xs">
                Nuevo
              </Button>
            </Tooltip>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        <AppShell.Section hiddenFrom="md" mb="md">
          <SelectorMes />
        </AppShell.Section>
        <AppShell.Section grow component={ScrollArea} mx="-md" px="md">
          <Stack gap="lg">
            {SECCIONES.map((s) => (
              <div key={s.grupo}>
                <Text size="10px" c="dimmed" fw={700} tt="uppercase" mb={6} px={12} style={{ letterSpacing: "0.14em" }}>
                  {s.grupo}
                </Text>
                <Stack gap={2}>
                  {s.items.map((i) => (
                    <NavLink key={i.to} to={i.to} end={i.to === "/"} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} onClick={close}>
                      <i.icono size={18} />
                      <span style={{ flex: 1 }}>{i.label}</span>
                      {i.nuevo && (
                        <Badge size="xs" variant="gradient" gradient={{ from: "cyan", to: "violet" }}>
                          IA
                        </Badge>
                      )}
                    </NavLink>
                  ))}
                </Stack>
              </div>
            ))}
          </Stack>
        </AppShell.Section>
        <AppShell.Section>
          <Divider mb="sm" color="var(--sv-border)" />
          <Menu position="top-start" width={220} shadow="lg">
            <Menu.Target>
              <UnstyledButton w="100%" p={8} className="row-hover" style={{ borderRadius: 12 }}>
                <Group gap="sm" wrap="nowrap">
                  <Avatar radius="xl" variant="gradient" gradient={{ from: "cyan", to: "violet" }} size={36}>
                    {iniciales}
                  </Avatar>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm" fw={600} truncate>
                      {usuario?.nombre}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {usuario?.correo}
                    </Text>
                  </Box>
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<Settings size={15} />} onClick={ir("/ajustes")}>
                Ajustes
              </Menu.Item>
              <Menu.Item leftSection={<LogOut size={15} />} color="red" onClick={salir}>
                Cerrar sesión
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Box maw={1440} mx="auto" key={pathname}>
          <Suspense fallback={<Center h={400}><Loader type="dots" color="cyan" /></Center>}>
            <Outlet context={{ nuevoMovimiento: () => setNuevo(true) }} />
          </Suspense>
        </Box>
      </AppShell.Main>

      <TransactionModal opened={nuevo} onClose={() => setNuevo(false)} />
      <Spotlight
        actions={acciones}
        nothingFound="Nada por aquí…"
        highlightQuery
        shortcut={["mod + K", "/"]}
        searchProps={{ leftSection: <Search size={18} />, placeholder: "Busca una sección o acción…" }}
        radius="lg"
        overlayProps={{ backgroundOpacity: 0.55, blur: 6 }}
      />
    </AppShell>
  )
}
