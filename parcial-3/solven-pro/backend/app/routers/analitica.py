from typing import Annotated

from fastapi import APIRouter, Query
from sqlmodel import select

from app.database import SessionDep
from app.dependencies import MesOpcional, UsuarioActual
from app.models import Movimiento
from app.schemas import (
    Alerta,
    Comparativa,
    Dashboard,
    Metricas,
    MovimientoPublico,
    PuntoDiario,
    PuntoTendencia,
    Pronostico,
    SaludFinanciera,
)
from app.services import analitica as A

metricas_router = APIRouter(prefix="/metrics", tags=["Métricas"])
router = APIRouter(prefix="/analytics", tags=["Analítica"])
dashboard_router = APIRouter(tags=["Dashboard"])


@metricas_router.get("", response_model=Metricas, summary="Ingresos, gastos, balance y deudas del mes")
def obtener_metricas(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return A.calcular_metricas(session, usuario.id, month)


@router.get("/trend", response_model=list[PuntoTendencia], summary="Evolución de los últimos N meses")
def tendencia(
    month: MesOpcional, usuario: UsuarioActual, session: SessionDep,
    months: Annotated[int, Query(ge=2, le=24)] = 6,
):
    return A.tendencia(session, usuario.id, month, months)


@router.get("/daily", response_model=list[PuntoDiario], summary="Serie diaria del mes con gasto acumulado")
def diario(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return A.serie_diaria(session, usuario.id, month)


@router.get("/compare", response_model=Comparativa, summary="Comparación contra el mes anterior")
def comparar(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return A.comparativa(session, usuario.id, month)


@router.get("/forecast", response_model=Pronostico, summary="Proyección de cierre de mes")
def pronosticar(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return A.pronostico(session, usuario.id, month)


@router.get("/health-score", response_model=SaludFinanciera, summary="Puntaje de salud financiera (0-100)")
def salud(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return A.salud_financiera(session, usuario.id, month)


@router.get("/top", summary="Conceptos en los que más gastas")
def top(month: MesOpcional, usuario: UsuarioActual, session: SessionDep, limit: Annotated[int, Query(ge=1, le=20)] = 8):
    return A.top_conceptos(session, usuario.id, month, limit)


@router.get("/weekdays", summary="Gasto promedio por día de la semana")
def dias_semana(usuario: UsuarioActual, session: SessionDep, months: Annotated[int, Query(ge=1, le=12)] = 3):
    return A.mapa_semanal(session, usuario.id, months)


@router.get("/alerts", response_model=list[Alerta], summary="Alertas: presupuestos, deudas, recurrentes y metas")
def obtener_alertas(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return A.alertas(session, usuario.id, month)


@dashboard_router.get("/dashboard", response_model=Dashboard, summary="Todo lo del panel principal en una sola llamada")
def dashboard(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    recientes = session.exec(
        select(Movimiento).where(Movimiento.usuario_id == usuario.id)
        .order_by(Movimiento.fecha.desc(), Movimiento.id.desc()).limit(8)
    ).all()
    return {
        "metricas": A.calcular_metricas(session, usuario.id, month),
        "salud": A.salud_financiera(session, usuario.id, month),
        "pronostico": A.pronostico(session, usuario.id, month),
        "alertas": A.alertas(session, usuario.id, month),
        "recientes": [MovimientoPublico.model_validate(m, from_attributes=True) for m in recientes],
        "metas": A.metas_del_usuario(session, usuario.id),
        "presupuestos": A.estado_presupuestos(session, usuario.id, month),
    }
