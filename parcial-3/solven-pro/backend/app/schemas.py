from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

Monto = Decimal
TipoMovimiento = Literal["ingreso", "gasto", "deuda"]
TipoFlujo = Literal["ingreso", "gasto"]
Direccion = Literal["me_deben", "debo"]
Color = str


# ---------- Autenticación y perfil ----------

class UsuarioIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=100)
    correo: EmailStr
    contrasena: str = Field(min_length=8, max_length=72)  # bcrypt usa 72 bytes


class UsuarioPublico(BaseModel):
    id: int
    nombre: str
    correo: EmailStr
    rol: str
    creado_en: datetime


class PerfilUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=100)
    correo: EmailStr | None = None


class CambioContrasena(BaseModel):
    actual: str = Field(min_length=1, max_length=72)
    nueva: str = Field(min_length=8, max_length=72)


class ConfirmacionContrasena(BaseModel):
    contrasena: str = Field(min_length=1, max_length=72)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ---------- Categorías ----------

class CategoriaIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=50)
    tipo: TipoFlujo
    color: Color = Field(default="#38bdf8", pattern=r"^#[0-9a-fA-F]{6}$")
    icono: str = Field(default="tag", max_length=30)


class CategoriaUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=50)
    color: Color | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    icono: str | None = Field(default=None, max_length=30)


class CategoriaPublica(BaseModel):
    id: int
    nombre: str
    tipo: str
    color: str
    icono: str
    sistema: bool


# ---------- Movimientos ----------

class TransaccionIn(BaseModel):
    tipo: TipoMovimiento
    monto: Monto = Field(gt=0, max_digits=12, decimal_places=2)
    descripcion: str = Field(min_length=1, max_length=255)
    categoria_id: int | None = None
    contraparte: str | None = Field(default=None, max_length=100)
    direccion_deuda: Direccion | None = None
    fecha: date = Field(default_factory=date.today)
    texto_original: str | None = Field(default=None, max_length=500)


class TransaccionUpdate(BaseModel):
    tipo: TipoMovimiento | None = None
    monto: Monto | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    descripcion: str | None = Field(default=None, min_length=1, max_length=255)
    categoria_id: int | None = None
    contraparte: str | None = Field(default=None, max_length=100)
    direccion_deuda: Direccion | None = None
    fecha: date | None = None


class MovimientoPublico(BaseModel):
    id: int
    tipo: str
    monto: float
    descripcion: str | None
    contraparte: str | None
    direccion_deuda: str | None
    categoria_id: int | None
    recurrente_id: int | None
    fecha: date
    texto_original: str | None
    saldada: bool
    saldada_en: datetime | None
    creado_en: datetime


class PaginaMovimientos(BaseModel):
    total: int
    suma_ingresos: float
    suma_gastos: float
    items: list[MovimientoPublico]


class IdsIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=500)


class ResultadoLote(BaseModel):
    procesados: int


class ResultadoImportacion(BaseModel):
    importados: int
    errores: list[str]


class FraseIn(BaseModel):
    texto: str = Field(min_length=1, max_length=500)


class MovimientoInterpretado(BaseModel):
    tipo: str
    monto: float
    descripcion: str
    contraparte: str | None
    direccion_deuda: str | None
    categoria_id: int | None
    fecha: date
    texto_original: str


# ---------- Deudas ----------

class DeudaPersona(BaseModel):
    contraparte: str
    direccion_deuda: str
    total: float
    cantidad: int
    mas_antigua: date
    dias: int
    movimientos: list[MovimientoPublico]


class SaldarPersonaIn(BaseModel):
    contraparte: str = Field(min_length=1, max_length=100)
    direccion_deuda: Direccion


# ---------- Presupuestos ----------

class PresupuestoIn(BaseModel):
    categoria_id: int
    mes: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    limite: Monto = Field(gt=0, max_digits=12, decimal_places=2)


class PresupuestoUpdate(BaseModel):
    limite: Monto = Field(gt=0, max_digits=12, decimal_places=2)


class PresupuestoPublico(BaseModel):
    id: int
    categoria_id: int
    categoria: str
    color: str
    icono: str
    mes: str
    limite: float
    gastado: float
    restante: float
    porcentaje: float
    estado: Literal["ok", "alerta", "excedido"]
    proyeccion: float


class CopiarPresupuestosIn(BaseModel):
    desde: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    hacia: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")


# ---------- Metas ----------

class MetaIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=80)
    objetivo: Monto = Field(gt=0, max_digits=12, decimal_places=2)
    fecha_limite: date | None = None
    color: Color = Field(default="#a78bfa", pattern=r"^#[0-9a-fA-F]{6}$")
    icono: str = Field(default="target", max_length=30)


class MetaUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=80)
    objetivo: Monto | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    fecha_limite: date | None = None
    color: Color | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    icono: str | None = Field(default=None, max_length=30)


class MetaPublica(BaseModel):
    id: int
    nombre: str
    objetivo: float
    ahorrado: float
    restante: float
    porcentaje: float
    completada: bool
    fecha_limite: date | None
    dias_restantes: int | None
    aporte_mensual_sugerido: float | None
    color: str
    icono: str
    creado_en: datetime


class AportacionIn(BaseModel):
    monto: Monto = Field(max_digits=12, decimal_places=2)
    nota: str | None = Field(default=None, max_length=255)
    fecha: date = Field(default_factory=date.today)


class AportacionPublica(BaseModel):
    id: int
    meta_id: int
    monto: float
    nota: str | None
    fecha: date
    creado_en: datetime


# ---------- Recurrentes ----------

class RecurrenteIn(BaseModel):
    tipo: TipoFlujo
    monto: Monto = Field(gt=0, max_digits=12, decimal_places=2)
    descripcion: str = Field(min_length=1, max_length=255)
    categoria_id: int | None = None
    dia: int = Field(ge=1, le=28)
    activo: bool = True


class RecurrenteUpdate(BaseModel):
    monto: Monto | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    descripcion: str | None = Field(default=None, min_length=1, max_length=255)
    categoria_id: int | None = None
    dia: int | None = Field(default=None, ge=1, le=28)
    activo: bool | None = None


class RecurrentePublico(BaseModel):
    id: int
    tipo: str
    monto: float
    descripcion: str
    categoria_id: int | None
    dia: int
    activo: bool
    ultimo_mes_aplicado: str | None
    aplicado_este_mes: bool
    proxima_fecha: date
    vencido: bool


# ---------- Métricas y analítica ----------

class GastoCategoria(BaseModel):
    categoria: str
    total: float
    color: str = "#94a3b8"


class DeudasPendientes(BaseModel):
    me_deben: float
    debo: float


class Metricas(BaseModel):
    mes: str
    ingresos: float
    gastos: float
    balance: float
    gastos_por_categoria: list[GastoCategoria]
    deudas: DeudasPendientes


class PuntoTendencia(BaseModel):
    mes: str
    ingresos: float
    gastos: float
    balance: float
    tasa_ahorro: float


class PuntoDiario(BaseModel):
    fecha: date
    ingresos: float
    gastos: float
    acumulado_gastos: float
    movimientos: int


class ComparativaCategoria(BaseModel):
    categoria: str
    color: str
    actual: float
    anterior: float
    diferencia: float
    variacion: float | None


class Comparativa(BaseModel):
    mes: str
    mes_anterior: str
    ingresos: ComparativaCategoria
    gastos: ComparativaCategoria
    categorias: list[ComparativaCategoria]


class Pronostico(BaseModel):
    mes: str
    dias_transcurridos: int
    dias_del_mes: int
    gastos_a_la_fecha: float
    ingresos_a_la_fecha: float
    promedio_diario: float
    recurrentes_pendientes: float
    gastos_proyectados: float
    ingresos_proyectados: float
    balance_proyectado: float
    presupuesto_total: float | None


class ComponenteSalud(BaseModel):
    nombre: str
    puntos: float
    maximo: float
    detalle: str


class SaludFinanciera(BaseModel):
    mes: str
    puntaje: int
    nivel: Literal["crítico", "en riesgo", "estable", "saludable", "excelente"]
    componentes: list[ComponenteSalud]


class Alerta(BaseModel):
    tipo: str
    severidad: Literal["info", "aviso", "peligro"]
    titulo: str
    detalle: str
    enlace: str


class Dashboard(BaseModel):
    metricas: Metricas
    salud: SaludFinanciera
    pronostico: Pronostico
    alertas: list[Alerta]
    recientes: list[MovimientoPublico]
    metas: list[MetaPublica]
    presupuestos: list[PresupuestoPublico]


class Insight(BaseModel):
    mes: str
    contenido: str
    meta_ahorro: float | None
    generado_en: datetime


class MensajeChat(BaseModel):
    rol: Literal["usuario", "asistente"]
    texto: str = Field(max_length=2000)


class ChatIn(BaseModel):
    pregunta: str = Field(min_length=1, max_length=500)
    historial: list[MensajeChat] = Field(default_factory=list, max_length=10)


class ChatRespuesta(BaseModel):
    respuesta: str
    sugerencias: list[str]
    fuente: Literal["gemini", "reglas"]
