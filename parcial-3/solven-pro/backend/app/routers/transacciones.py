import csv
import io
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Annotated, Literal

from fastapi import APIRouter, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlmodel import Session, delete, func, or_, select

from app.database import SessionDep
from app.dependencies import PATRON_MES, UsuarioActual, categoria_visible, categorias_del_usuario, no_encontrado
from app.models import Movimiento, Usuario
from app.schemas import (
    FraseIn,
    IdsIn,
    MovimientoInterpretado,
    MovimientoPublico,
    PaginaMovimientos,
    ResultadoImportacion,
    ResultadoLote,
    TransaccionIn,
    TransaccionUpdate,
)
from app.services.analitica import rango_del_mes
from app.services.ia import FraseNoEntendida, interpretar_frase

router = APIRouter(prefix="/transactions", tags=["Transacciones"])


def movimiento_propio(session: Session, usuario: Usuario, movimiento_id: int) -> Movimiento:
    movimiento = session.get(Movimiento, movimiento_id)
    if movimiento is None or movimiento.usuario_id != usuario.id:
        raise no_encontrado("El movimiento")
    return movimiento


def validar_coherencia(session: Session, usuario: Usuario, tipo: str, direccion, categoria_id) -> None:
    if tipo == "deuda" and direccion is None:
        raise HTTPException(status_code=400, detail="Indica si te deben o si debes (direccion_deuda)")
    if tipo != "deuda" and direccion is not None:
        raise HTTPException(status_code=400, detail="direccion_deuda solo aplica a deudas")
    if categoria_id is not None:
        if tipo == "deuda":
            raise HTTPException(status_code=400, detail="Las deudas no llevan categoría")
        categoria_visible(session, usuario, categoria_id, tipo)


# ---------- consulta ----------

@router.get("", response_model=PaginaMovimientos, summary="Listar con filtros, búsqueda y paginación")
def listar_movimientos(
    usuario: UsuarioActual,
    session: SessionDep,
    month: Annotated[str | None, Query(pattern=PATRON_MES)] = None,
    desde: date | None = None,
    hasta: date | None = None,
    tipo: Literal["ingreso", "gasto", "deuda"] | None = None,
    categoria_id: int | None = None,
    q: Annotated[str | None, Query(max_length=100, description="Busca en descripción y contraparte")] = None,
    monto_min: Annotated[float | None, Query(ge=0)] = None,
    monto_max: Annotated[float | None, Query(ge=0)] = None,
    pendientes: Annotated[bool | None, Query(description="Solo deudas sin saldar")] = None,
    orden: Literal["fecha_desc", "fecha_asc", "monto_desc", "monto_asc"] = "fecha_desc",
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=200)] = 50,
):
    filtros = [Movimiento.usuario_id == usuario.id]
    if month:
        inicio, fin = rango_del_mes(month)
        filtros += [Movimiento.fecha >= inicio, Movimiento.fecha < fin]
    if desde:
        filtros.append(Movimiento.fecha >= desde)
    if hasta:
        filtros.append(Movimiento.fecha <= hasta)
    if tipo:
        filtros.append(Movimiento.tipo == tipo)
    if categoria_id is not None:
        filtros.append(Movimiento.categoria_id == categoria_id)
    if q:
        patron = f"%{q.strip()}%"
        filtros.append(or_(Movimiento.descripcion.ilike(patron), Movimiento.contraparte.ilike(patron)))
    if monto_min is not None:
        filtros.append(Movimiento.monto >= monto_min)
    if monto_max is not None:
        filtros.append(Movimiento.monto <= monto_max)
    if pendientes:
        filtros += [Movimiento.tipo == "deuda", Movimiento.saldada == False]  # noqa: E712

    total = session.exec(select(func.count(Movimiento.id)).where(*filtros)).one()
    sumas = dict(
        session.exec(
            select(Movimiento.tipo, func.sum(Movimiento.monto)).where(*filtros).group_by(Movimiento.tipo)
        ).all()
    )
    ordenes = {
        "fecha_desc": (Movimiento.fecha.desc(), Movimiento.id.desc()),
        "fecha_asc": (Movimiento.fecha.asc(), Movimiento.id.asc()),
        "monto_desc": (Movimiento.monto.desc(), Movimiento.id.desc()),
        "monto_asc": (Movimiento.monto.asc(), Movimiento.id.asc()),
    }
    items = session.exec(
        select(Movimiento).where(*filtros).order_by(*ordenes[orden]).offset((page - 1) * size).limit(size)
    ).all()
    return {
        "total": total,
        "suma_ingresos": float(sumas.get("ingreso", 0)),
        "suma_gastos": float(sumas.get("gasto", 0)),
        "items": items,
    }


@router.get("/export", summary="Descargar movimientos en CSV")
def exportar_csv(
    usuario: UsuarioActual,
    session: SessionDep,
    month: Annotated[str | None, Query(pattern=PATRON_MES)] = None,
):
    filtros = [Movimiento.usuario_id == usuario.id]
    if month:
        inicio, fin = rango_del_mes(month)
        filtros += [Movimiento.fecha >= inicio, Movimiento.fecha < fin]
    nombres = {c.id: c.nombre for c in categorias_del_usuario(session, usuario.id)}
    movimientos = session.exec(select(Movimiento).where(*filtros).order_by(Movimiento.fecha, Movimiento.id)).all()

    salida = io.StringIO()
    salida.write("﻿")  # BOM para que Excel respete los acentos
    escritor = csv.writer(salida)
    escritor.writerow(["fecha", "tipo", "monto", "descripcion", "categoria", "contraparte", "direccion_deuda", "saldada"])
    for m in movimientos:
        escritor.writerow([
            m.fecha.isoformat(), m.tipo, f"{m.monto:.2f}", m.descripcion or "",
            nombres.get(m.categoria_id, ""), m.contraparte or "", m.direccion_deuda or "",
            "si" if m.saldada else "no",
        ])
    nombre = f"solven_{month or 'todo'}.csv"
    return StreamingResponse(
        iter([salida.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )


@router.get("/{movimiento_id}", response_model=MovimientoPublico)
def obtener_movimiento(movimiento_id: int, usuario: UsuarioActual, session: SessionDep):
    return movimiento_propio(session, usuario, movimiento_id)


# ---------- escritura ----------

@router.post("", response_model=MovimientoPublico, status_code=status.HTTP_201_CREATED)
def nueva_transaccion(datos: TransaccionIn, usuario: UsuarioActual, session: SessionDep):
    validar_coherencia(session, usuario, datos.tipo, datos.direccion_deuda, datos.categoria_id)
    movimiento = Movimiento(usuario_id=usuario.id, **datos.model_dump())
    if datos.tipo != "deuda":
        movimiento.contraparte = None
    session.add(movimiento)
    session.commit()
    session.refresh(movimiento)
    return movimiento


@router.post("/parse", response_model=MovimientoInterpretado, summary="Interpretar una frase con IA (no guarda)")
def interpretar(datos: FraseIn, usuario: UsuarioActual, session: SessionDep):
    try:
        return interpretar_frase(datos.texto, categorias_del_usuario(session, usuario.id))
    except FraseNoEntendida as error:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(error))


@router.post("/quick", response_model=MovimientoPublico, status_code=status.HTTP_201_CREATED,
             summary="Interpretar una frase con IA y guardarla en un paso")
def captura_rapida(datos: FraseIn, usuario: UsuarioActual, session: SessionDep):
    interpretado = interpretar(datos, usuario, session)
    return nueva_transaccion(TransaccionIn(**interpretado), usuario, session)


@router.patch("/{movimiento_id}", response_model=MovimientoPublico, summary="Editar un movimiento")
def editar_movimiento(movimiento_id: int, datos: TransaccionUpdate, usuario: UsuarioActual, session: SessionDep):
    movimiento = movimiento_propio(session, usuario, movimiento_id)
    cambios = datos.model_dump(exclude_unset=True)
    nuevo = {**movimiento.model_dump(), **cambios}
    if nuevo["tipo"] != "deuda":
        nuevo["direccion_deuda"] = None
        nuevo["contraparte"] = None
    else:
        nuevo["categoria_id"] = None
    validar_coherencia(session, usuario, nuevo["tipo"], nuevo["direccion_deuda"], nuevo["categoria_id"])
    for campo in ("tipo", "monto", "descripcion", "categoria_id", "contraparte", "direccion_deuda", "fecha"):
        setattr(movimiento, campo, nuevo[campo])
    if movimiento.tipo != "deuda":
        movimiento.saldada, movimiento.saldada_en = False, None
    session.add(movimiento)
    session.commit()
    session.refresh(movimiento)
    return movimiento


@router.post("/{movimiento_id}/duplicate", response_model=MovimientoPublico, status_code=status.HTTP_201_CREATED,
             summary="Duplicar un movimiento con fecha de hoy")
def duplicar_movimiento(movimiento_id: int, usuario: UsuarioActual, session: SessionDep):
    original = movimiento_propio(session, usuario, movimiento_id)
    copia = Movimiento(
        usuario_id=usuario.id, tipo=original.tipo, monto=original.monto, descripcion=original.descripcion,
        categoria_id=original.categoria_id, contraparte=original.contraparte,
        direccion_deuda=original.direccion_deuda, fecha=date.today(),
    )
    session.add(copia)
    session.commit()
    session.refresh(copia)
    return copia


@router.patch("/{movimiento_id}/settle", response_model=MovimientoPublico, summary="Marcar deuda como saldada")
def saldar(movimiento_id: int, usuario: UsuarioActual, session: SessionDep):
    movimiento = movimiento_propio(session, usuario, movimiento_id)
    if movimiento.tipo != "deuda":
        raise HTTPException(status_code=400, detail="El movimiento no es una deuda")
    if movimiento.saldada:
        raise HTTPException(status_code=400, detail="La deuda ya está saldada")
    movimiento.saldada, movimiento.saldada_en = True, datetime.now(timezone.utc)
    session.add(movimiento)
    session.commit()
    session.refresh(movimiento)
    return movimiento


@router.patch("/{movimiento_id}/unsettle", response_model=MovimientoPublico, summary="Reabrir una deuda saldada")
def reabrir(movimiento_id: int, usuario: UsuarioActual, session: SessionDep):
    movimiento = movimiento_propio(session, usuario, movimiento_id)
    if movimiento.tipo != "deuda" or not movimiento.saldada:
        raise HTTPException(status_code=400, detail="Solo se pueden reabrir deudas saldadas")
    movimiento.saldada, movimiento.saldada_en = False, None
    session.add(movimiento)
    session.commit()
    session.refresh(movimiento)
    return movimiento


@router.delete("/{movimiento_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_movimiento(movimiento_id: int, usuario: UsuarioActual, session: SessionDep):
    session.delete(movimiento_propio(session, usuario, movimiento_id))
    session.commit()


@router.post("/bulk-delete", response_model=ResultadoLote, summary="Eliminar varios movimientos")
def eliminar_varios(datos: IdsIn, usuario: UsuarioActual, session: SessionDep):
    resultado = session.exec(
        delete(Movimiento).where(Movimiento.usuario_id == usuario.id, Movimiento.id.in_(datos.ids))
    )
    session.commit()
    return {"procesados": resultado.rowcount}


@router.post("/bulk-categorize", response_model=ResultadoLote, summary="Asignar una categoría a varios movimientos")
def categorizar_varios(
    datos: IdsIn, categoria_id: Annotated[int, Query()], usuario: UsuarioActual, session: SessionDep
):
    categoria = categoria_visible(session, usuario, categoria_id)
    movimientos = session.exec(
        select(Movimiento).where(
            Movimiento.usuario_id == usuario.id, Movimiento.id.in_(datos.ids), Movimiento.tipo == categoria.tipo
        )
    ).all()
    for m in movimientos:
        m.categoria_id = categoria.id
        session.add(m)
    session.commit()
    return {"procesados": len(movimientos)}


@router.post("/import", response_model=ResultadoImportacion, summary="Importar movimientos desde CSV")
async def importar_csv(archivo: Annotated[UploadFile, File()], usuario: UsuarioActual, session: SessionDep):
    """Columnas: fecha (AAAA-MM-DD), tipo, monto, descripcion y opcionales categoria, contraparte, direccion_deuda."""
    contenido = (await archivo.read())[:1_000_000].decode("utf-8-sig", errors="replace")
    lector = csv.DictReader(io.StringIO(contenido))
    categorias = {(c.nombre.lower(), c.tipo): c.id for c in categorias_del_usuario(session, usuario.id)}
    importados, errores = 0, []
    for numero, fila in enumerate(lector, start=2):
        if numero > 2001:
            errores.append("Se importaron solo las primeras 2,000 filas")
            break
        try:
            tipo = (fila.get("tipo") or "").strip().lower()
            if tipo not in ("ingreso", "gasto", "deuda"):
                raise ValueError("tipo inválido")
            monto = Decimal((fila.get("monto") or "").replace("$", "").replace(",", "").strip())
            if monto <= 0:
                raise ValueError("monto debe ser mayor a 0")
            direccion = (fila.get("direccion_deuda") or "").strip() or None
            if tipo == "deuda" and direccion not in ("me_deben", "debo"):
                raise ValueError("direccion_deuda debe ser me_deben o debo")
            categoria_id = categorias.get(((fila.get("categoria") or "").strip().lower(), tipo))
            session.add(Movimiento(
                usuario_id=usuario.id, tipo=tipo, monto=monto.quantize(Decimal("0.01")),
                descripcion=(fila.get("descripcion") or tipo).strip()[:255],
                categoria_id=None if tipo == "deuda" else categoria_id,
                contraparte=((fila.get("contraparte") or "").strip()[:100] or None) if tipo == "deuda" else None,
                direccion_deuda=direccion if tipo == "deuda" else None,
                fecha=date.fromisoformat((fila.get("fecha") or "").strip()),
            ))
            importados += 1
        except (ValueError, InvalidOperation) as error:
            errores.append(f"Fila {numero}: {error}")
    session.commit()
    return {"importados": importados, "errores": errores[:50]}

