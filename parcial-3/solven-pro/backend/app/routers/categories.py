from fastapi import APIRouter, HTTPException, status
from sqlmodel import func, or_, select

from app.database import SessionDep
from app.dependencies import UsuarioActual, categorias_del_usuario, no_encontrado
from app.models import Categoria, Movimiento
from app.schemas import CategoriaIn, CategoriaPublica, CategoriaUpdate

router = APIRouter(prefix="/categories", tags=["Categorías"])


def publica(c: Categoria) -> dict:
    return {**c.model_dump(), "sistema": c.usuario_id is None}


def categoria_propia(session, usuario, categoria_id: int) -> Categoria:
    categoria = session.get(Categoria, categoria_id)
    if categoria is None or categoria.usuario_id not in (None, usuario.id):
        raise no_encontrado("La categoría")
    if categoria.usuario_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Las categorías del sistema no se pueden modificar")
    return categoria


def validar_nombre_unico(session, usuario, nombre: str, tipo: str, excluir: int | None = None) -> None:
    consulta = select(Categoria).where(
        or_(Categoria.usuario_id == None, Categoria.usuario_id == usuario.id),  # noqa: E711
        func.lower(Categoria.nombre) == nombre.lower(),
        Categoria.tipo == tipo,
    )
    if excluir:
        consulta = consulta.where(Categoria.id != excluir)
    if session.exec(consulta).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Ya existe la categoría «{nombre}»")


@router.get("", response_model=list[CategoriaPublica])
def listar_categorias(usuario: UsuarioActual, session: SessionDep):
    return [publica(c) for c in categorias_del_usuario(session, usuario.id)]


@router.post("", response_model=CategoriaPublica, status_code=status.HTTP_201_CREATED)
def crear_categoria(datos: CategoriaIn, usuario: UsuarioActual, session: SessionDep):
    nombre = datos.nombre.strip()
    validar_nombre_unico(session, usuario, nombre, datos.tipo)
    categoria = Categoria(usuario_id=usuario.id, nombre=nombre, tipo=datos.tipo, color=datos.color, icono=datos.icono)
    session.add(categoria)
    session.commit()
    session.refresh(categoria)
    return publica(categoria)


@router.patch("/{categoria_id}", response_model=CategoriaPublica)
def editar_categoria(categoria_id: int, datos: CategoriaUpdate, usuario: UsuarioActual, session: SessionDep):
    categoria = categoria_propia(session, usuario, categoria_id)
    cambios = datos.model_dump(exclude_unset=True, exclude_none=True)
    if "nombre" in cambios:
        cambios["nombre"] = cambios["nombre"].strip()
        validar_nombre_unico(session, usuario, cambios["nombre"], categoria.tipo, excluir=categoria.id)
    for campo, valor in cambios.items():
        setattr(categoria, campo, valor)
    session.add(categoria)
    session.commit()
    session.refresh(categoria)
    return publica(categoria)


@router.delete("/{categoria_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_categoria(categoria_id: int, usuario: UsuarioActual, session: SessionDep):
    """Los movimientos de la categoría se conservan y quedan «Sin categoría»."""
    categoria = categoria_propia(session, usuario, categoria_id)
    session.delete(categoria)
    session.commit()


@router.get("/{categoria_id}/stats", summary="Total, número de movimientos y promedio de una categoría")
def estadisticas_categoria(categoria_id: int, usuario: UsuarioActual, session: SessionDep):
    categoria = session.get(Categoria, categoria_id)
    if categoria is None or categoria.usuario_id not in (None, usuario.id):
        raise no_encontrado("La categoría")
    total, cantidad, primera, ultima = session.exec(
        select(
            func.coalesce(func.sum(Movimiento.monto), 0),
            func.count(Movimiento.id),
            func.min(Movimiento.fecha),
            func.max(Movimiento.fecha),
        ).where(Movimiento.usuario_id == usuario.id, Movimiento.categoria_id == categoria_id)
    ).one()
    return {
        "categoria": publica(categoria),
        "total": round(float(total), 2),
        "movimientos": cantidad,
        "promedio": round(float(total) / cantidad, 2) if cantidad else 0,
        "primera": primera,
        "ultima": ultima,
    }
