from fastapi import APIRouter, HTTPException, status
from sqlmodel import select

from app.database import SessionDep
from app.dependencies import MesOpcional, UsuarioActual, categoria_visible, no_encontrado
from app.models import Presupuesto
from app.schemas import CopiarPresupuestosIn, PresupuestoIn, PresupuestoPublico, PresupuestoUpdate, ResultadoLote
from app.services.analitica import estado_presupuestos, gastos_por_categoria, mover_mes, rango_del_mes

router = APIRouter(prefix="/budgets", tags=["Presupuestos"])


def presupuesto_propio(session, usuario, presupuesto_id: int) -> Presupuesto:
    presupuesto = session.get(Presupuesto, presupuesto_id)
    if presupuesto is None or presupuesto.usuario_id != usuario.id:
        raise no_encontrado("El presupuesto")
    return presupuesto


def publico(session, usuario_id: int, presupuesto: Presupuesto) -> dict:
    return next(p for p in estado_presupuestos(session, usuario_id, presupuesto.mes) if p["id"] == presupuesto.id)


@router.get("", response_model=list[PresupuestoPublico], summary="Presupuestos del mes con avance y proyección")
def listar(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    return estado_presupuestos(session, usuario.id, month)


@router.post("", response_model=PresupuestoPublico, status_code=status.HTTP_201_CREATED)
def crear(datos: PresupuestoIn, usuario: UsuarioActual, session: SessionDep):
    categoria_visible(session, usuario, datos.categoria_id, "gasto")
    existe = session.exec(
        select(Presupuesto).where(
            Presupuesto.usuario_id == usuario.id,
            Presupuesto.categoria_id == datos.categoria_id,
            Presupuesto.mes == datos.mes,
        )
    ).first()
    if existe:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ya hay un presupuesto para esa categoría en ese mes")
    presupuesto = Presupuesto(usuario_id=usuario.id, **datos.model_dump())
    session.add(presupuesto)
    session.commit()
    session.refresh(presupuesto)
    return publico(session, usuario.id, presupuesto)


@router.patch("/{presupuesto_id}", response_model=PresupuestoPublico)
def editar(presupuesto_id: int, datos: PresupuestoUpdate, usuario: UsuarioActual, session: SessionDep):
    presupuesto = presupuesto_propio(session, usuario, presupuesto_id)
    presupuesto.limite = datos.limite
    session.add(presupuesto)
    session.commit()
    return publico(session, usuario.id, presupuesto)


@router.delete("/{presupuesto_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(presupuesto_id: int, usuario: UsuarioActual, session: SessionDep):
    session.delete(presupuesto_propio(session, usuario, presupuesto_id))
    session.commit()


@router.post("/copy", response_model=ResultadoLote, summary="Copiar los presupuestos de un mes a otro")
def copiar(datos: CopiarPresupuestosIn, usuario: UsuarioActual, session: SessionDep):
    if datos.desde == datos.hacia:
        raise HTTPException(status_code=400, detail="Los meses deben ser distintos")
    origen = session.exec(select(Presupuesto).where(Presupuesto.usuario_id == usuario.id, Presupuesto.mes == datos.desde)).all()
    ya = set(session.exec(
        select(Presupuesto.categoria_id).where(Presupuesto.usuario_id == usuario.id, Presupuesto.mes == datos.hacia)
    ).all())
    nuevos = [
        Presupuesto(usuario_id=usuario.id, categoria_id=p.categoria_id, mes=datos.hacia, limite=p.limite)
        for p in origen if p.categoria_id not in ya
    ]
    session.add_all(nuevos)
    session.commit()
    return {"procesados": len(nuevos)}


@router.get("/suggest", summary="Sugerir límites según el promedio de los últimos 3 meses")
def sugerir(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    acumulado: dict[int, dict] = {}
    for i in range(1, 4):
        inicio, fin = rango_del_mes(mover_mes(month, -i))
        for c in gastos_por_categoria(session, usuario.id, inicio, fin):
            if c["categoria_id"] is None:
                continue
            item = acumulado.setdefault(c["categoria_id"], {"categoria_id": c["categoria_id"], "categoria": c["categoria"], "color": c["color"], "total": 0.0})
            item["total"] += c["total"]
    sugerencias = [
        {**c, "promedio": round(c["total"] / 3, 2), "sugerido": max(50, round(c["total"] / 3 * 0.9 / 50) * 50)}
        for c in acumulado.values()
    ]
    sugerencias.sort(key=lambda c: c["promedio"], reverse=True)
    return sugerencias
