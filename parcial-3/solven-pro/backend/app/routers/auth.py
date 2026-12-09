from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import select

from app.database import SessionDep
from app.dependencies import UsuarioActual
from app.models import Aportacion, Categoria, Meta, Movimiento, Presupuesto, Recomendacion, Recurrente, Usuario
from app.schemas import (
    CambioContrasena,
    ConfirmacionContrasena,
    PerfilUpdate,
    Token,
    UsuarioIn,
    UsuarioPublico,
)
from app.security import crear_token, hashear_contrasena, verificar_contrasena

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/register", response_model=UsuarioPublico, status_code=status.HTTP_201_CREATED)
def registrar(datos: UsuarioIn, session: SessionDep):
    correo = datos.correo.lower()
    if session.exec(select(Usuario).where(Usuario.correo == correo)).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="El correo ya está registrado")

    usuario = Usuario(nombre=datos.nombre, correo=correo, contrasena_hash=hashear_contrasena(datos.contrasena))
    session.add(usuario)
    session.commit()
    session.refresh(usuario)
    return usuario


# El formulario de OAuth2 usa "username"; aquí el username es el correo
@router.post("/login", response_model=Token)
def iniciar_sesion(formulario: Annotated[OAuth2PasswordRequestForm, Depends()], session: SessionDep):
    usuario = session.exec(select(Usuario).where(Usuario.correo == formulario.username.lower())).first()
    if usuario is None or not verificar_contrasena(formulario.password, usuario.contrasena_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return Token(access_token=crear_token(usuario.id))


@router.post("/refresh", response_model=Token, summary="Renovar el token de sesión")
def renovar_token(usuario: UsuarioActual):
    return Token(access_token=crear_token(usuario.id))


@router.get("/me", response_model=UsuarioPublico)
def usuario_actual(usuario: UsuarioActual):
    return usuario


@router.patch("/me", response_model=UsuarioPublico, summary="Actualizar nombre o correo")
def actualizar_perfil(datos: PerfilUpdate, usuario: UsuarioActual, session: SessionDep):
    if datos.correo is not None:
        correo = datos.correo.lower()
        otro = session.exec(select(Usuario).where(Usuario.correo == correo, Usuario.id != usuario.id)).first()
        if otro:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="El correo ya está registrado")
        usuario.correo = correo
    if datos.nombre is not None:
        usuario.nombre = datos.nombre
    session.add(usuario)
    session.commit()
    session.refresh(usuario)
    return usuario


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT, summary="Cambiar contraseña")
def cambiar_contrasena(datos: CambioContrasena, usuario: UsuarioActual, session: SessionDep):
    if not verificar_contrasena(datos.actual, usuario.contrasena_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="La contraseña actual no es correcta")
    if datos.actual == datos.nueva:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="La nueva contraseña debe ser distinta")
    usuario.contrasena_hash = hashear_contrasena(datos.nueva)
    session.add(usuario)
    session.commit()


@router.get("/me/export", summary="Exportar todos mis datos (JSON)")
def exportar_datos(usuario: UsuarioActual, session: SessionDep):
    def filas(modelo, *condiciones):
        return [r.model_dump(mode="json") for r in session.exec(select(modelo).where(*condiciones)).all()]

    metas = session.exec(select(Meta.id).where(Meta.usuario_id == usuario.id)).all()
    return {
        "usuario": UsuarioPublico.model_validate(usuario, from_attributes=True).model_dump(mode="json"),
        "categorias": filas(Categoria, Categoria.usuario_id == usuario.id),
        "movimientos": filas(Movimiento, Movimiento.usuario_id == usuario.id),
        "presupuestos": filas(Presupuesto, Presupuesto.usuario_id == usuario.id),
        "metas": filas(Meta, Meta.usuario_id == usuario.id),
        "aportaciones": filas(Aportacion, Aportacion.meta_id.in_(metas)) if metas else [],
        "recurrentes": filas(Recurrente, Recurrente.usuario_id == usuario.id),
        "recomendaciones": filas(Recomendacion, Recomendacion.usuario_id == usuario.id),
    }


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT, summary="Eliminar mi cuenta y todos mis datos")
def eliminar_cuenta(datos: ConfirmacionContrasena, usuario: UsuarioActual, session: SessionDep):
    if not verificar_contrasena(datos.contrasena, usuario.contrasena_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="La contraseña no es correcta")
    session.delete(usuario)
    session.commit()
