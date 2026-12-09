from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, Text, UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


def ahora() -> datetime:
    return datetime.now(timezone.utc)


class Usuario(SQLModel, table=True):
    __tablename__ = "usuarios"

    id: int | None = Field(default=None, primary_key=True)
    nombre: str = Field(max_length=100)
    correo: str = Field(max_length=255, unique=True, index=True)
    contrasena_hash: str = Field(max_length=255)
    rol: str = Field(default="usuario", max_length=20)
    creado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    categorias: list["Categoria"] = Relationship(back_populates="usuario", cascade_delete=True)
    movimientos: list["Movimiento"] = Relationship(back_populates="usuario", cascade_delete=True)
    recomendaciones: list["Recomendacion"] = Relationship(back_populates="usuario", cascade_delete=True)
    presupuestos: list["Presupuesto"] = Relationship(back_populates="usuario", cascade_delete=True)
    metas: list["Meta"] = Relationship(back_populates="usuario", cascade_delete=True)
    recurrentes: list["Recurrente"] = Relationship(back_populates="usuario", cascade_delete=True)


class Categoria(SQLModel, table=True):
    __tablename__ = "categorias"

    id: int | None = Field(default=None, primary_key=True)
    # NULL = categoría del sistema, visible para todos los usuarios
    usuario_id: int | None = Field(default=None, foreign_key="usuarios.id", index=True, ondelete="CASCADE")
    nombre: str = Field(max_length=50)
    tipo: str = Field(max_length=10)  # ingreso | gasto
    color: str = Field(default="#38bdf8", max_length=7)
    icono: str = Field(default="tag", max_length=30)

    usuario: Usuario | None = Relationship(back_populates="categorias")


class Movimiento(SQLModel, table=True):
    __tablename__ = "movimientos"
    __table_args__ = (CheckConstraint("monto > 0", name="ck_movimientos_monto"),)

    id: int | None = Field(default=None, primary_key=True)
    usuario_id: int = Field(foreign_key="usuarios.id", index=True, ondelete="CASCADE")
    categoria_id: int | None = Field(default=None, foreign_key="categorias.id", ondelete="SET NULL")
    recurrente_id: int | None = Field(default=None, foreign_key="recurrentes.id", ondelete="SET NULL")
    tipo: str = Field(max_length=10)  # ingreso | gasto | deuda
    monto: Decimal = Field(max_digits=12, decimal_places=2)
    descripcion: str | None = Field(default=None, max_length=255)
    contraparte: str | None = Field(default=None, max_length=100)
    direccion_deuda: str | None = Field(default=None, max_length=10)  # me_deben | debo
    saldada: bool = False
    saldada_en: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    texto_original: str | None = Field(default=None, sa_type=Text)
    fecha: date = Field(default_factory=date.today, index=True)
    creado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    usuario: Usuario | None = Relationship(back_populates="movimientos")


class Recomendacion(SQLModel, table=True):
    __tablename__ = "recomendaciones"

    id: int | None = Field(default=None, primary_key=True)
    usuario_id: int = Field(foreign_key="usuarios.id", index=True, ondelete="CASCADE")
    mes: str = Field(max_length=7)  # AAAA-MM
    contenido: str = Field(sa_type=Text)
    meta_ahorro: Decimal | None = Field(default=None, max_digits=12, decimal_places=2)
    generado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    usuario: Usuario | None = Relationship(back_populates="recomendaciones")


class Presupuesto(SQLModel, table=True):
    __tablename__ = "presupuestos"
    __table_args__ = (
        UniqueConstraint("usuario_id", "categoria_id", "mes", name="uq_presupuesto_categoria_mes"),
        CheckConstraint("limite > 0", name="ck_presupuestos_limite"),
    )

    id: int | None = Field(default=None, primary_key=True)
    usuario_id: int = Field(foreign_key="usuarios.id", index=True, ondelete="CASCADE")
    categoria_id: int = Field(foreign_key="categorias.id", ondelete="CASCADE")
    mes: str = Field(max_length=7, index=True)
    limite: Decimal = Field(max_digits=12, decimal_places=2)
    creado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    usuario: Usuario | None = Relationship(back_populates="presupuestos")


class Meta(SQLModel, table=True):
    __tablename__ = "metas"
    __table_args__ = (CheckConstraint("objetivo > 0", name="ck_metas_objetivo"),)

    id: int | None = Field(default=None, primary_key=True)
    usuario_id: int = Field(foreign_key="usuarios.id", index=True, ondelete="CASCADE")
    nombre: str = Field(max_length=80)
    objetivo: Decimal = Field(max_digits=12, decimal_places=2)
    fecha_limite: date | None = None
    color: str = Field(default="#a78bfa", max_length=7)
    icono: str = Field(default="target", max_length=30)
    creado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    usuario: Usuario | None = Relationship(back_populates="metas")
    aportaciones: list["Aportacion"] = Relationship(back_populates="meta", cascade_delete=True)


class Aportacion(SQLModel, table=True):
    __tablename__ = "aportaciones"
    __table_args__ = (CheckConstraint("monto <> 0", name="ck_aportaciones_monto"),)

    id: int | None = Field(default=None, primary_key=True)
    meta_id: int = Field(foreign_key="metas.id", index=True, ondelete="CASCADE")
    monto: Decimal = Field(max_digits=12, decimal_places=2)  # negativo = retiro
    nota: str | None = Field(default=None, max_length=255)
    fecha: date = Field(default_factory=date.today)
    creado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    meta: Meta | None = Relationship(back_populates="aportaciones")


class Recurrente(SQLModel, table=True):
    __tablename__ = "recurrentes"
    __table_args__ = (
        CheckConstraint("monto > 0", name="ck_recurrentes_monto"),
        CheckConstraint("dia BETWEEN 1 AND 28", name="ck_recurrentes_dia"),
    )

    id: int | None = Field(default=None, primary_key=True)
    usuario_id: int = Field(foreign_key="usuarios.id", index=True, ondelete="CASCADE")
    categoria_id: int | None = Field(default=None, foreign_key="categorias.id", ondelete="SET NULL")
    tipo: str = Field(max_length=10)  # ingreso | gasto
    monto: Decimal = Field(max_digits=12, decimal_places=2)
    descripcion: str = Field(max_length=255)
    dia: int = 1
    activo: bool = True
    ultimo_mes_aplicado: str | None = Field(default=None, max_length=7)
    creado_en: datetime = Field(default_factory=ahora, sa_type=DateTime(timezone=True))

    usuario: Usuario | None = Relationship(back_populates="recurrentes")
