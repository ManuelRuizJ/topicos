from typing import Annotated

from fastapi import Depends
from sqlmodel import Session, SQLModel, create_engine, select

from app.config import settings

engine = create_engine(settings.database_url, echo=settings.sql_echo)


def crear_tablas() -> None:
    from app import models  # noqa: F401
    SQLModel.metadata.create_all(engine)


# (nombre, tipo, color, icono de lucide)
CATEGORIAS_SISTEMA = [
    ("Comida", "gasto", "#f97316", "utensils"),
    ("Transporte", "gasto", "#38bdf8", "bus"),
    ("Escuela", "gasto", "#a78bfa", "graduation-cap"),
    ("Entretenimiento", "gasto", "#f472b6", "gamepad-2"),
    ("Salud", "gasto", "#34d399", "heart-pulse"),
    ("Servicios", "gasto", "#facc15", "plug"),
    ("Otros gastos", "gasto", "#94a3b8", "package"),
    ("Beca", "ingreso", "#22d3ee", "award"),
    ("Trabajo", "ingreso", "#4ade80", "briefcase"),
    ("Mesada", "ingreso", "#c084fc", "home"),
    ("Otros ingresos", "ingreso", "#a3e635", "coins"),
]


def crear_categorias_sistema() -> None:
    from app.models import Categoria

    with Session(engine) as session:
        existentes = {
            c.nombre: c for c in session.exec(select(Categoria).where(Categoria.usuario_id == None)).all()  # noqa: E711
        }
        for nombre, tipo, color, icono in CATEGORIAS_SISTEMA:
            if nombre not in existentes:
                session.add(Categoria(nombre=nombre, tipo=tipo, color=color, icono=icono))
        session.commit()


def get_session():
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]
