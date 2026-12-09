from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from sqlmodel import func, select

from app.database import SessionDep
from app.dependencies import UsuarioActual
from app.models import Movimiento
from app.schemas import DeudaPersona, MovimientoPublico, ResultadoLote, SaldarPersonaIn
from app.services.analitica import deudas_por_persona

router = APIRouter(prefix="/debts", tags=["Deudas"])


@router.get("", response_model=list[DeudaPersona], summary="Deudas pendientes agrupadas por persona")
def listar_deudas(usuario: UsuarioActual, session: SessionDep):
    return deudas_por_persona(session, usuario.id)


@router.get("/history", response_model=list[MovimientoPublico], summary="Últimas deudas saldadas")
def historial(usuario: UsuarioActual, session: SessionDep, limit: int = 30):
    return session.exec(
        select(Movimiento)
        .where(Movimiento.usuario_id == usuario.id, Movimiento.tipo == "deuda", Movimiento.saldada == True)  # noqa: E712
        .order_by(Movimiento.saldada_en.desc())
        .limit(min(limit, 100))
    ).all()


@router.get("/summary", summary="Totales de deudas pendientes y saldadas")
def resumen(usuario: UsuarioActual, session: SessionDep):
    filas = session.exec(
        select(Movimiento.direccion_deuda, Movimiento.saldada, func.sum(Movimiento.monto), func.count(Movimiento.id))
        .where(Movimiento.usuario_id == usuario.id, Movimiento.tipo == "deuda")
        .group_by(Movimiento.direccion_deuda, Movimiento.saldada)
    ).all()
    datos = {
        f"{d}_{'saldadas' if s else 'pendientes'}": {"total": round(float(t), 2), "cantidad": n}
        for d, s, t, n in filas
    }
    vacio = {"total": 0.0, "cantidad": 0}
    personas = len({(p["contraparte"], p["direccion_deuda"]) for p in deudas_por_persona(session, usuario.id)})
    return {
        "me_deben": datos.get("me_deben_pendientes", vacio),
        "debo": datos.get("debo_pendientes", vacio),
        "cobradas": datos.get("me_deben_saldadas", vacio),
        "pagadas": datos.get("debo_saldadas", vacio),
        "personas": personas,
    }


@router.post("/settle-person", response_model=ResultadoLote, summary="Saldar todas las deudas con una persona")
def saldar_persona(datos: SaldarPersonaIn, usuario: UsuarioActual, session: SessionDep):
    movimientos = session.exec(
        select(Movimiento).where(
            Movimiento.usuario_id == usuario.id,
            Movimiento.tipo == "deuda",
            Movimiento.saldada == False,  # noqa: E712
            Movimiento.direccion_deuda == datos.direccion_deuda,
            func.coalesce(func.trim(Movimiento.contraparte), "Sin nombre") == datos.contraparte.strip(),
        )
    ).all()
    if not movimientos:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No hay deudas pendientes con esa persona")
    cuando = datetime.now(timezone.utc)
    for m in movimientos:
        m.saldada, m.saldada_en = True, cuando
        session.add(m)
    session.commit()
    return {"procesados": len(movimientos)}
