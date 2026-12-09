from fastapi import APIRouter, HTTPException, status
from sqlmodel import func, select

from app.database import SessionDep
from app.dependencies import UsuarioActual, no_encontrado
from app.models import Aportacion, Meta
from app.schemas import AportacionIn, AportacionPublica, MetaIn, MetaPublica, MetaUpdate
from app.services.analitica import estado_meta, metas_del_usuario

router = APIRouter(prefix="/goals", tags=["Metas de ahorro"])


def meta_propia(session, usuario, meta_id: int) -> Meta:
    meta = session.get(Meta, meta_id)
    if meta is None or meta.usuario_id != usuario.id:
        raise no_encontrado("La meta")
    return meta


@router.get("", response_model=list[MetaPublica])
def listar(usuario: UsuarioActual, session: SessionDep):
    return metas_del_usuario(session, usuario.id)


@router.post("", response_model=MetaPublica, status_code=status.HTTP_201_CREATED)
def crear(datos: MetaIn, usuario: UsuarioActual, session: SessionDep):
    meta = Meta(usuario_id=usuario.id, **datos.model_dump())
    session.add(meta)
    session.commit()
    session.refresh(meta)
    return estado_meta(session, meta)


@router.get("/{meta_id}", response_model=MetaPublica)
def obtener(meta_id: int, usuario: UsuarioActual, session: SessionDep):
    return estado_meta(session, meta_propia(session, usuario, meta_id))


@router.patch("/{meta_id}", response_model=MetaPublica)
def editar(meta_id: int, datos: MetaUpdate, usuario: UsuarioActual, session: SessionDep):
    meta = meta_propia(session, usuario, meta_id)
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        if valor is not None or campo == "fecha_limite":
            setattr(meta, campo, valor)
    session.add(meta)
    session.commit()
    session.refresh(meta)
    return estado_meta(session, meta)


@router.delete("/{meta_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(meta_id: int, usuario: UsuarioActual, session: SessionDep):
    session.delete(meta_propia(session, usuario, meta_id))
    session.commit()


@router.get("/{meta_id}/contributions", response_model=list[AportacionPublica])
def aportaciones(meta_id: int, usuario: UsuarioActual, session: SessionDep):
    meta_propia(session, usuario, meta_id)
    return session.exec(
        select(Aportacion).where(Aportacion.meta_id == meta_id).order_by(Aportacion.fecha.desc(), Aportacion.id.desc())
    ).all()


@router.post("/{meta_id}/contributions", response_model=AportacionPublica, status_code=status.HTTP_201_CREATED,
             summary="Aportar (monto positivo) o retirar (monto negativo)")
def aportar(meta_id: int, datos: AportacionIn, usuario: UsuarioActual, session: SessionDep):
    meta_propia(session, usuario, meta_id)
    if datos.monto == 0:
        raise HTTPException(status_code=400, detail="El monto no puede ser 0")
    if datos.monto < 0:
        ahorrado = session.exec(
            select(func.coalesce(func.sum(Aportacion.monto), 0)).where(Aportacion.meta_id == meta_id)
        ).one()
        if -datos.monto > ahorrado:
            raise HTTPException(status_code=400, detail=f"Solo tienes ${float(ahorrado):,.2f} ahorrados en esta meta")
    aportacion = Aportacion(meta_id=meta_id, **datos.model_dump())
    session.add(aportacion)
    session.commit()
    session.refresh(aportacion)
    return aportacion


@router.delete("/{meta_id}/contributions/{aportacion_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_aportacion(meta_id: int, aportacion_id: int, usuario: UsuarioActual, session: SessionDep):
    meta_propia(session, usuario, meta_id)
    aportacion = session.get(Aportacion, aportacion_id)
    if aportacion is None or aportacion.meta_id != meta_id:
        raise no_encontrado("La aportación")
    session.delete(aportacion)
    session.commit()
