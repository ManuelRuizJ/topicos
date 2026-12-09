import { forwardRef, useEffect, useState } from "react"
import { ActionIcon, Badge, Box, Button, Card, Group, Kbd, Loader, Text, TextInput, Transition } from "@mantine/core"
import { CornerDownLeft, Pencil, Sparkles, X } from "lucide-react"
import { notifications } from "@mantine/notifications"
import { api } from "../lib/api"
import { COLORES_TIPO, ETIQUETA_TIPO, dinero, fechaLarga } from "../lib/format"
import { useAccion, useCategoriasPorId } from "../hooks/data"
import { CategoriaChip } from "./ui"
import TransactionModal from "./TransactionModal"

const EJEMPLOS = [
  "Compré un café en $65",
  "Le presté 200 a Luis",
  "Me depositaron la beca de 2800",
  "Ayer pagué 120 de Uber",
  "Mariana me prestó 300",
  "Gasté 450 en el súper",
]

const QuickCapture = forwardRef(function QuickCapture({ compacto = false }, ref) {
  const [texto, setTexto] = useState("")
  const [ejemplo, setEjemplo] = useState(0)
  const [interpretando, setInterpretando] = useState(false)
  const [propuesta, setPropuesta] = useState(null)
  const [editar, setEditar] = useState(false)
  const porId = useCategoriasPorId()

  useEffect(() => {
    const t = setInterval(() => setEjemplo((i) => (i + 1) % EJEMPLOS.length), 3200)
    return () => clearInterval(t)
  }, [])

  const guardar = useAccion((p) => api.crearMovimiento(p), {
    exito: (m) => `${ETIQUETA_TIPO[m.tipo]} de ${dinero(m.monto)} guardado`,
    onSuccess: () => {
      setPropuesta(null)
      setTexto("")
    },
  })

  const interpretar = async (e) => {
    e?.preventDefault()
    if (!texto.trim() || interpretando) return
    setInterpretando(true)
    try {
      setPropuesta(await api.interpretar(texto.trim()))
    } catch (err) {
      notifications.show({ title: "No entendí la frase", message: err.message, color: "orange" })
    } finally {
      setInterpretando(false)
    }
  }

  const categoria = propuesta?.categoria_id ? porId[propuesta.categoria_id] : null

  return (
    <Box pos="relative">
      <form onSubmit={interpretar}>
        <TextInput
          ref={ref}
          size={compacto ? "md" : "lg"}
          radius="xl"
          value={texto}
          onChange={(e) => setTexto(e.currentTarget.value)}
          placeholder={`Escribe un movimiento… «${EJEMPLOS[ejemplo]}»`}
          leftSection={interpretando ? <Loader size={18} color="cyan" /> : <Sparkles size={18} color="#22d3ee" />}
          rightSectionWidth={compacto ? 44 : 120}
          rightSection={
            compacto ? (
              <ActionIcon type="submit" variant="gradient" gradient={{ from: "cyan", to: "violet" }} radius="xl" disabled={!texto.trim()}>
                <CornerDownLeft size={16} />
              </ActionIcon>
            ) : (
              <Button
                type="submit"
                size="xs"
                radius="xl"
                variant="gradient"
                gradient={{ from: "cyan", to: "violet" }}
                disabled={!texto.trim()}
                loading={interpretando}
                rightSection={<CornerDownLeft size={14} />}
              >
                Interpretar
              </Button>
            )
          }
          styles={{
            input: {
              background: "rgba(15,22,38,.85)",
              border: "1px solid rgba(34,211,238,.25)",
              boxShadow: "0 0 0 4px rgba(34,211,238,.05)",
            },
          }}
        />
      </form>

      <Transition mounted={Boolean(propuesta)} transition="pop-top-left" duration={180}>
        {(styles) => (
          <Card style={{ ...styles, zIndex: 30 }} pos="absolute" top="calc(100% + 8px)" left={0} right={0} p="md" className="grad-border glow">
            {propuesta && (
              <>
                <Group justify="space-between" mb="sm">
                  <Group gap={6}>
                    <Sparkles size={14} color="#22d3ee" />
                    <Text size="xs" c="dimmed" fw={600} tt="uppercase" style={{ letterSpacing: ".06em" }}>
                      Esto entendí
                    </Text>
                  </Group>
                  <ActionIcon variant="subtle" color="gray" size="sm" onClick={() => setPropuesta(null)}>
                    <X size={14} />
                  </ActionIcon>
                </Group>
                <Group justify="space-between" align="center" wrap="wrap" gap="md">
                  <Group gap="lg" wrap="wrap">
                    <Text fz={28} fw={800} ff="heading" c={COLORES_TIPO[propuesta.tipo]} className="num">
                      {propuesta.tipo === "gasto" ? "−" : propuesta.tipo === "ingreso" ? "+" : ""}
                      {dinero(propuesta.monto)}
                    </Text>
                    <Group gap={6}>
                      <Badge variant="light" color={propuesta.tipo === "ingreso" ? "teal" : propuesta.tipo === "gasto" ? "pink" : "yellow"}>
                        {ETIQUETA_TIPO[propuesta.tipo]}
                      </Badge>
                      {propuesta.tipo === "deuda" ? (
                        <Badge variant="outline" color="yellow">
                          {propuesta.direccion_deuda === "me_deben" ? `${propuesta.contraparte ?? "Alguien"} te debe` : `Le debes a ${propuesta.contraparte ?? "alguien"}`}
                        </Badge>
                      ) : (
                        <CategoriaChip categoria={categoria} />
                      )}
                      <Badge variant="default">{fechaLarga(propuesta.fecha)}</Badge>
                    </Group>
                  </Group>
                  <Group gap="xs">
                    <Button variant="default" size="sm" leftSection={<Pencil size={14} />} onClick={() => setEditar(true)}>
                      Ajustar
                    </Button>
                    <Button
                      size="sm"
                      variant="gradient"
                      gradient={{ from: "cyan", to: "violet" }}
                      loading={guardar.isPending}
                      onClick={() => guardar.mutate(propuesta)}
                      rightSection={<Kbd size="xs">↵</Kbd>}
                      autoFocus
                    >
                      Confirmar
                    </Button>
                  </Group>
                </Group>
                <Text size="xs" c="dimmed" mt="sm" lineClamp={1}>
                  {propuesta.descripcion}
                </Text>
              </>
            )}
          </Card>
        )}
      </Transition>

      <TransactionModal
        opened={editar}
        onClose={() => {
          setEditar(false)
          setPropuesta(null)
          setTexto("")
        }}
        inicial={propuesta}
        titulo="Revisa lo que entendió la IA"
      />
    </Box>
  )
})

export default QuickCapture
