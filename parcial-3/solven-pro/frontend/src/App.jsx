import { lazy } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import { Center, Loader, Stack, Text } from "@mantine/core"
import { useAuth } from "./context/app"
import Layout from "./components/Layout"
import Auth from "./pages/Auth"
const Dashboard = lazy(() => import("./pages/Dashboard"))
const Movimientos = lazy(() => import("./pages/Movimientos"))
const Analitica = lazy(() => import("./pages/Analitica"))
const Asistente = lazy(() => import("./pages/Asistente"))
const Presupuestos = lazy(() => import("./pages/Presupuestos"))
const Metas = lazy(() => import("./pages/Metas"))
const Recurrentes = lazy(() => import("./pages/Recurrentes"))
const Deudas = lazy(() => import("./pages/Deudas"))
const Categorias = lazy(() => import("./pages/Categorias"))
const Ajustes = lazy(() => import("./pages/Ajustes"))

function Cargando() {
  return (
    <Center h="100vh">
      <Stack align="center" gap="sm">
        <img src="/favicon.svg" width={48} alt="" />
        <Loader type="dots" color="cyan" />
        <Text size="xs" c="dimmed">Cargando tu sesión…</Text>
      </Stack>
    </Center>
  )
}

export default function App() {
  const { usuario, cargando } = useAuth()
  if (cargando) return <Cargando />

  if (!usuario) {
    return (
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route path="/registro" element={<Auth />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="movimientos" element={<Movimientos />} />
        <Route path="analitica" element={<Analitica />} />
        <Route path="asistente" element={<Asistente />} />
        <Route path="presupuestos" element={<Presupuestos />} />
        <Route path="metas" element={<Metas />} />
        <Route path="recurrentes" element={<Recurrentes />} />
        <Route path="deudas" element={<Deudas />} />
        <Route path="categorias" element={<Categorias />} />
        <Route path="ajustes" element={<Ajustes />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
