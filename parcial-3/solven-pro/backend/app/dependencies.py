from datetime import date
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Query, status
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session, or_, select

from app.config import settings
from app.database import SessionDep
from app.models import Categoria, Usuario

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

PATRON_MES = r"^\d{4}-(0[1-9]|1[0-2])$"


def get_current_user(token: Annotated[str, Depends(oauth2_scheme)], session: SessionDep) -> Usuario:
    credenciales_invalidas = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido o expirado",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        datos = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        usuario_id = int(datos["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise credenciales_invalidas

    usuario = session.get(Usuario, usuario_id)
    if usuario is None:
        raise credenciales_invalidas
    return usuario


UsuarioActual = Annotated[Usuario, Depends(get_current_user)]

Mes = Annotated[str, Query(pattern=PATRON_MES, examples=["2026-12"])]


def mes_actual() -> str:
    return date.today().strftime("%Y-%m")


def _mes_o_actual(month: Annotated[str | None, Query(pattern=PATRON_MES, examples=["2026-12"])] = None) -> str:
    return month or mes_actual()


MesOpcional = Annotated[str, Depends(_mes_o_actual)]


def no_encontrado(recurso: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{recurso} no existe")


def categoria_visible(session: Session, usuario: Usuario, categoria_id: int, tipo: str | None = None) -> Categoria:
    categoria = session.get(Categoria, categoria_id)
    if categoria is None or categoria.usuario_id not in (None, usuario.id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="La categoría no existe")
    if tipo and categoria.tipo != tipo:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"La categoría «{categoria.nombre}» es de tipo {categoria.tipo}, no {tipo}",
        )
    return categoria


def categorias_del_usuario(session: Session, usuario_id: int) -> list[Categoria]:
    return list(
        session.exec(
            select(Categoria)
            .where(or_(Categoria.usuario_id == None, Categoria.usuario_id == usuario_id))  # noqa: E711
            .order_by(Categoria.tipo, Categoria.id)
        ).all()
    )
