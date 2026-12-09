import { useState } from "react"
import { Alert, Badge, Button, Grid, Group, Kbd, PasswordInput, SimpleGrid, Stack, Table, Text, TextInput } from "@mantine/core"
import { modals } from "@mantine/modals"
import { notifications } from "@mantine/notifications"
import { useQuery } from "@tanstack/react-query"
import { AlertTriangle, Database, Download, KeyRound, Settings, User } from "lucide-react"
import { useAuth } from "../context/app"
import { useAccion } from "../hooks/data"
import { api } from "../lib/api"
import { dayjs } from "../lib/format"
import { PageHeader, Seccion } from "../components/ui"

const ATAJOS = [
  ["Ctrl K", "Buscar o ejecutar acciones"],
  ["N", "Nuevo movimiento"],
  ["G D", "Ir al panel"],
  ["G M", "Movimientos"],
  ["G A", "Analítica"],
  ["G I", "Asistente IA"],
  ["G P", "Presupuestos"],
  ["G S", "Metas"],
  ["G R", "Recurrentes"],
  ["G U", "Deudas"],
]

export default function Ajustes() {
  const { usuario, setUsuario, salir } = useAuth()
  const [perfil, setPerfil] = useState({ nombre: usuario.nombre, correo: usuario.correo })
  const [pwd, setPwd] = useState({ actual: "", nueva: "" })
  const { data: salud } = useQuery({ queryKey: ["health"], queryFn: () => fetch("/api/health").then((r) => r.json()) })

  const guardarPerfil = useAccion(() => api.editarPerfil(perfil), { exito: "Perfil actualizado", invalidar: [], onSuccess: setUsuario })
  const cambiarPwd = useAccion(() => api.cambiarContrasena(pwd), { exito: "Contraseña actualizada", invalidar: [], onSuccess: () => setPwd({ actual: "", nueva: "" }) })
  const demo = useAccion(api.cargarDemo, { exito: "Datos de ejemplo cargados" })

  const exportar = async () => {
    const datos = await api.exportarTodo()
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }))
    Object.assign(document.createElement("a"), { href: url, download: "solven_mis_datos.json" }).click()
    URL.revokeObjectURL(url)
    notifications.show({ message: "Descargaste todos tus datos", color: "teal" })
  }

  const eliminarCuenta = () => {
    let contrasena = ""
    modals.openConfirmModal({
      title: "Eliminar cuenta definitivamente",
      children: (
        <Stack>
          <Text size="sm">Se borrarán tu cuenta y todos tus datos. Escribe tu contraseña para confirmar.</Text>
          <PasswordInput placeholder="Contraseña" onChange={(e) => (contrasena = e.currentTarget.value)} data-autofocus />
        </Stack>
      ),
      labels: { confirm: "Eliminar todo", cancel: "Cancelar" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        try {
          await api.eliminarCuenta(contrasena)
          salir()
        } catch (e) {
          notifications.show({ title: "No se eliminó", message: e.message, color: "red" })
        }
      },
    })
  }

  return (
    <>
      <PageHeader titulo="Ajustes" descripcion={`Miembro desde el ${dayjs(usuario.creado_en).format("D [de] MMMM [de] YYYY")}`} icono={Settings} />
      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Stack gap="lg">
            <Seccion titulo={<Group gap={8}><User size={16} /><Text fw={700}>Perfil</Text></Group>} className="fade-in">
              <form onSubmit={(e) => { e.preventDefault(); guardarPerfil.mutate() }}>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput label="Nombre" value={perfil.nombre} onChange={(e) => setPerfil({ ...perfil, nombre: e.currentTarget.value })} required minLength={2} />
                  <TextInput label="Correo" type="email" value={perfil.correo} onChange={(e) => setPerfil({ ...perfil, correo: e.currentTarget.value })} required />
                </SimpleGrid>
                <Group justify="flex-end" mt="md">
                  <Button type="submit" loading={guardarPerfil.isPending} disabled={perfil.nombre === usuario.nombre && perfil.correo === usuario.correo}>
                    Guardar
                  </Button>
                </Group>
              </form>
            </Seccion>
            <Seccion titulo={<Group gap={8}><KeyRound size={16} /><Text fw={700}>Contraseña</Text></Group>} className="fade-in fade-in-1">
              <form onSubmit={(e) => { e.preventDefault(); cambiarPwd.mutate() }}>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <PasswordInput label="Contraseña actual" value={pwd.actual} onChange={(e) => setPwd({ ...pwd, actual: e.currentTarget.value })} required />
                  <PasswordInput label="Nueva contraseña" description="Mínimo 8 caracteres" value={pwd.nueva} onChange={(e) => setPwd({ ...pwd, nueva: e.currentTarget.value })} required minLength={8} />
                </SimpleGrid>
                <Group justify="flex-end" mt="md">
                  <Button type="submit" loading={cambiarPwd.isPending}>Cambiar contraseña</Button>
                </Group>
              </form>
            </Seccion>
            <Seccion titulo={<Group gap={8}><Database size={16} /><Text fw={700}>Tus datos</Text></Group>} className="fade-in fade-in-2">
              <Stack>
                <Group justify="space-between">
                  <div>
                    <Text fw={500}>Exportar todo (JSON)</Text>
                    <Text size="xs" c="dimmed">Movimientos, metas, presupuestos, recurrentes y consejos.</Text>
                  </div>
                  <Button variant="default" leftSection={<Download size={15} />} onClick={exportar}>Descargar</Button>
                </Group>
                <Group justify="space-between">
                  <div>
                    <Text fw={500}>Cargar datos de ejemplo</Text>
                    <Text size="xs" c="dimmed">Reemplaza tus datos por 4 meses de ejemplo. Ideal para una demo.</Text>
                  </div>
                  <Button
                    variant="light"
                    color="orange"
                    loading={demo.isPending}
                    onClick={() =>
                      modals.openConfirmModal({
                        title: "¿Cargar datos de ejemplo?",
                        children: <Text size="sm">Se borrarán tus datos actuales.</Text>,
                        labels: { confirm: "Cargar", cancel: "Cancelar" },
                        confirmProps: { color: "orange" },
                        onConfirm: () => demo.mutate(),
                      })
                    }
                  >
                    Cargar demo
                  </Button>
                </Group>
              </Stack>
            </Seccion>
            <Alert variant="light" color="red" radius="lg" icon={<AlertTriangle size={18} />} title="Zona de peligro" className="fade-in fade-in-3">
              <Group justify="space-between">
                <Text size="sm">Eliminar tu cuenta borra todo de forma permanente.</Text>
                <Button color="red" variant="outline" size="xs" onClick={eliminarCuenta}>Eliminar cuenta</Button>
              </Group>
            </Alert>
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Stack gap="lg">
            <Seccion titulo="Atajos de teclado" className="fade-in fade-in-1">
              <Table verticalSpacing={6}>
                <Table.Tbody>
                  {ATAJOS.map(([k, d]) => (
                    <Table.Tr key={k}>
                      <Table.Td w={90}>
                        <Group gap={4}>{k.split(" ").map((p) => <Kbd key={p} size="xs">{p}</Kbd>)}</Group>
                      </Table.Td>
                      <Table.Td><Text size="sm" c="dimmed">{d}</Text></Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Seccion>
            <Seccion titulo="Estado del sistema" className="fade-in fade-in-2">
              <Stack gap="xs">
                {[
                  ["API", salud?.status === "ok"],
                  ["Base de datos", salud?.database === "ok"],
                ].map(([t, ok]) => (
                  <Group key={t} justify="space-between">
                    <Text size="sm">{t}</Text>
                    <Group gap={6}>
                      {ok && <div className="pulse-dot" />}
                      <Text size="sm" c={ok ? "teal.4" : "red.4"}>{ok ? "En línea" : "Sin conexión"}</Text>
                    </Group>
                  </Group>
                ))}
                <Group justify="space-between">
                  <Text size="sm">Motor de IA</Text>
                  <Badge variant="light" color={salud?.ia === "gemini" ? "violet" : "gray"}>{salud?.ia === "gemini" ? "Gemini" : "Reglas locales"}</Badge>
                </Group>
              </Stack>
            </Seccion>
          </Stack>
        </Grid.Col>
      </Grid>
    </>
  )
}
