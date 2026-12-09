from fastapi import APIRouter, HTTPException, status
from sqlmodel import select

from app.database import SessionDep
from app.dependencies import MesOpcional, UsuarioActual, categoria_visible, mes_actual, no_encontrado
from app.models import Movimiento, Recurrente
from app.schemas import MovimientoPublico, RecurrenteIn, RecurrentePublico, RecurrenteUpdate
from app.services.analitica import estado_recurrente, fecha_en_mes

router = APIRouter(prefix="/recurring", tags=["Recurrentes"])


def recurrente_propio(session, usuario, recurrente_id: int) -> Recurrente:
    r = session.get(Recurrente, recurrente_id)
    if r is None or r.usuario_id != usuario.id:
        raise no_encontrado("El recurrente")
    return r


def aplicar(session, r: Recurrente, mes: str) -> Movimiento:
    movimiento = Movimiento(
        usuario_id=r.usuario_id, recurrente_id=r.id, tipo=r.tipo, monto=r.monto,
        descripcion=r.descripcion, categoria_id=r.categoria_id, fecha=fecha_en_mes(mes, r.dia),
    )
    r.ultimo_mes_aplicado = mes
    session.add(movimiento)
    session.add(r)
    return movimiento


@router.get("", response_model=list[RecurrentePublico], summary="Pagos e ingresos fijos con su estado del mes")
def listar(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    filas = session.exec(select(Recurrente).where(Recurrente.usuario_id == usuario.id).order_by(Recurrente.dia)).all()
    return [estado_recurrente(r, month) for r in filas]


@router.post("", response_model=RecurrentePublico, status_code=status.HTTP_201_CREATED)
def crear(datos: RecurrenteIn, usuario: UsuarioActual, session: SessionDep):
    if datos.categoria_id is not None:
        categoria_visible(session, usuario, datos.categoria_id, datos.tipo)
    r = Recurrente(usuario_id=usuario.id, **datos.model_dump())
    session.add(r)
    session.commit()
    session.refresh(r)
    return estado_recurrente(r, mes_actual())


@router.patch("/{recurrente_id}", response_model=RecurrentePublico)
def editar(recurrente_id: int, datos: RecurrenteUpdate, usuario: UsuarioActual, session: SessionDep):
    r = recurrente_propio(session, usuario, recurrente_id)
    cambios = datos.model_dump(exclude_unset=True)
    if cambios.get("categoria_id") is not None:
        categoria_visible(session, usuario, cambios["categoria_id"], r.tipo)
    for campo, valor in cambios.items():
        if valor is not None or campo == "categoria_id":
            setattr(r, campo, valor)
    session.add(r)
    session.commit()
    session.refresh(r)
    return estado_recurrente(r, mes_actual())


@router.delete("/{recurrente_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(recurrente_id: int, usuario: UsuarioActual, session: SessionDep):
    session.delete(recurrente_propio(session, usuario, recurrente_id))
    session.commit()


@router.post("/{recurrente_id}/apply", response_model=MovimientoPublico, status_code=status.HTTP_201_CREATED,
             summary="Registrar el movimiento de este mes")
def aplicar_uno(recurrente_id: int, month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    r = recurrente_propio(session, usuario, recurrente_id)
    if r.ultimo_mes_aplicado and r.ultimo_mes_aplicado >= month:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ya se registró en ese mes")
    movimiento = aplicar(session, r, month)
    session.commit()
    session.refresh(movimiento)
    return movimiento


@router.post("/apply-due", response_model=list[MovimientoPublico], summary="Registrar todos los recurrentes vencidos")
def aplicar_vencidos(usuario: UsuarioActual, session: SessionDep):
    mes = mes_actual()
    filas = session.exec(select(Recurrente).where(Recurrente.usuario_id == usuario.id, Recurrente.activo == True)).all()  # noqa: E712
    movimientos = [aplicar(session, r, mes) for r in filas if estado_recurrente(r, mes)["vencido"]]
    session.commit()
    for m in movimientos:
        session.refresh(m)
    return movimientos
