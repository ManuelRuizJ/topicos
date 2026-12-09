import { useState } from "react"
import { Button, Group, Modal, NumberInput, SegmentedControl, Select, Stack, Text, TextInput } from "@mantine/core"
import { DateInput } from "@mantine/dates"
import { ArrowDownLeft, ArrowUpRight, Coins } from "lucide-react"
import { api } from "../lib/api"
import { hoyISO } from "../lib/format"
import { Icono } from "../lib/icons"
import { useAccion, useCategorias } from "../hooks/data"

const VACIO = {
  tipo: "gasto",
  monto: "",
  descripcion: "",
  categoria_id: null,
  contraparte: "",
  direccion_deuda: "me_deben",
  fecha: hoyISO(),
  texto_original: null,
}

function datosDesde(m) {
  return {
    tipo: m.tipo,
    monto: m.monto,
    descripcion: m.descripcion ?? "",
    categoria_id: m.categoria_id ? String(m.categoria_id) : null,
    contraparte: m.contraparte ?? "",
    direccion_deuda: m.direccion_deuda ?? "me_deben",
    fecha: m.fecha,
    texto_original: m.texto_original ?? null,
  }
}

/** Crea o edita un movimiento. `inicial` puede venir de la IA (interpretado) o de un movimiento existente. */
export default function TransactionModal({ opened, onClose, inicial, editarId, titulo }) {
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{titulo ?? (editarId ? "Editar movimiento" : "Nuevo movimiento")}</Text>} size="md">
      <Formulario key={editarId ?? "nuevo"} inicial={inicial} editarId={editarId} onClose={onClose} />
    </Modal>
  )
}

function Formulario({ inicial, editarId, onClose }) {
  const [f, setF] = useState(() => (inicial ? { ...VACIO, ...datosDesde(inicial) } : { ...VACIO, fecha: hoyISO() }))
  const { data: categorias = [] } = useCategorias()

  const guardar = useAccion(
    (payload) => (editarId ? api.editarMovimiento(editarId, payload) : api.crearMovimiento(payload)),
    { exito: editarId ? "Movimiento actualizado" : "Movimiento guardado", onSuccess: onClose },
  )

  const set = (campo) => (v) => setF((p) => ({ ...p, [campo]: v?.currentTarget ? v.currentTarget.value : v }))
  const esDeuda = f.tipo === "deuda"
  const opciones = categorias
    .filter((c) => c.tipo === f.tipo)
    .map((c) => ({ value: String(c.id), label: c.nombre, icono: c.icono, color: c.color }))

  const enviar = (e) => {
    e.preventDefault()
    guardar.mutate({
      tipo: f.tipo,
      monto: Number(f.monto),
      descripcion: f.descripcion.trim(),
      categoria_id: esDeuda || !f.categoria_id ? null : Number(f.categoria_id),
      contraparte: esDeuda ? f.contraparte.trim() || null : null,
      direccion_deuda: esDeuda ? f.direccion_deuda : null,
      fecha: f.fecha,
      ...(editarId ? {} : { texto_original: f.texto_original }),
    })
  }

  return (
      <form onSubmit={enviar}>
        <Stack gap="md">
          {f.texto_original && (
            <Text size="xs" c="dimmed" fs="italic">
              «{f.texto_original}»
            </Text>
          )}
          <SegmentedControl
            fullWidth
            value={f.tipo}
            onChange={(tipo) => setF((p) => ({ ...p, tipo, categoria_id: null }))}
            data={[
              { value: "gasto", label: <Group gap={6} justify="center"><ArrowUpRight size={15} />Gasto</Group> },
              { value: "ingreso", label: <Group gap={6} justify="center"><ArrowDownLeft size={15} />Ingreso</Group> },
              { value: "deuda", label: <Group gap={6} justify="center"><Coins size={15} />Deuda</Group> },
            ]}
            color={f.tipo === "ingreso" ? "teal" : f.tipo === "gasto" ? "pink" : "yellow"}
          />
          <NumberInput
            label="Monto"
            placeholder="0.00"
            prefix="$"
            thousandSeparator=","
            decimalScale={2}
            min={0.01}
            size="lg"
            required
            value={f.monto}
            onChange={set("monto")}
            data-autofocus
          />
          <TextInput label="Descripción" placeholder="¿En qué fue?" required maxLength={255} value={f.descripcion} onChange={set("descripcion")} />
          {esDeuda ? (
            <Group grow align="flex-end">
              <SegmentedControl
                value={f.direccion_deuda}
                onChange={set("direccion_deuda")}
                data={[
                  { value: "me_deben", label: "Me deben" },
                  { value: "debo", label: "Yo debo" },
                ]}
              />
              <TextInput label="Persona" placeholder="Nombre" value={f.contraparte} onChange={set("contraparte")} />
            </Group>
          ) : (
            <Select
              label="Categoría"
              placeholder="Elige una categoría"
              data={opciones}
              value={f.categoria_id}
              onChange={set("categoria_id")}
              clearable
              searchable
              renderOption={({ option }) => (
                <Group gap="sm">
                  <Icono nombre={option.icono} size={16} color={option.color} />
                  <Text size="sm">{option.label}</Text>
                </Group>
              )}
            />
          )}
          <DateInput label="Fecha" value={f.fecha} onChange={set("fecha")} valueFormat="D [de] MMMM YYYY" maxDate={undefined} required />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={guardar.isPending} variant="gradient" gradient={{ from: "cyan", to: "violet" }}>
              {editarId ? "Guardar cambios" : "Guardar"}
            </Button>
          </Group>
        </Stack>
      </form>
  )
}
