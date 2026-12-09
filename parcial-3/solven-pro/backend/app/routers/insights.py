from fastapi import APIRouter, status
from sqlmodel import delete, select

from app.database import SessionDep
from app.dependencies import MesOpcional, UsuarioActual, mes_actual
from app.models import Recomendacion, ahora
from app.schemas import ChatIn, ChatRespuesta, Insight
from app.services import analitica as A
from app.services.ia import generar_consejos, responder_chat

router = APIRouter(prefix="/insights", tags=["IA"])


@router.get("", response_model=Insight, summary="Consejos del mes (se guardan; usa regenerar=true para pedir otros)")
def obtener_insights(month: MesOpcional, usuario: UsuarioActual, session: SessionDep, regenerar: bool = False):
    recomendacion = session.exec(
        select(Recomendacion).where(Recomendacion.usuario_id == usuario.id, Recomendacion.mes == month)
    ).first()
    if recomendacion and not regenerar:
        return recomendacion

    consejos = generar_consejos(A.calcular_metricas(session, usuario.id, month))
    if recomendacion is None:
        recomendacion = Recomendacion(usuario_id=usuario.id, mes=month, contenido="")
    recomendacion.contenido = consejos["contenido"]
    recomendacion.meta_ahorro = consejos["meta_ahorro"]
    recomendacion.generado_en = ahora()
    session.add(recomendacion)
    session.commit()
    session.refresh(recomendacion)
    return recomendacion


@router.get("/history", response_model=list[Insight], summary="Consejos de meses anteriores")
def historial(usuario: UsuarioActual, session: SessionDep):
    return session.exec(
        select(Recomendacion).where(Recomendacion.usuario_id == usuario.id).order_by(Recomendacion.mes.desc())
    ).all()


@router.delete("", status_code=status.HTTP_204_NO_CONTENT, summary="Borrar los consejos guardados de un mes")
def borrar(month: MesOpcional, usuario: UsuarioActual, session: SessionDep):
    session.exec(delete(Recomendacion).where(Recomendacion.usuario_id == usuario.id, Recomendacion.mes == month))
    session.commit()


@router.post("/chat", response_model=ChatRespuesta, summary="Preguntarle al asistente sobre tus finanzas")
def chat(datos: ChatIn, usuario: UsuarioActual, session: SessionDep):
    mes = mes_actual()
    # Solo se comparten datos agregados, nunca la lista de movimientos
    deudas = [
        {k: d[k] for k in ("contraparte", "direccion_deuda", "total", "dias")}
        for d in A.deudas_por_persona(session, usuario.id)
    ]
    contexto = {
        "nombre": usuario.nombre.split()[0],
        "metricas": A.calcular_metricas(session, usuario.id, mes),
        "pronostico": A.pronostico(session, usuario.id, mes),
        "salud": A.salud_financiera(session, usuario.id, mes),
        "presupuestos": A.estado_presupuestos(session, usuario.id, mes),
        "metas": A.metas_del_usuario(session, usuario.id),
        "deudas_por_persona": deudas,
        "tendencia": A.tendencia(session, usuario.id, mes, 3),
        "top_conceptos": A.top_conceptos(session, usuario.id, mes, 5),
    }
    return responder_chat(datos.pregunta, [m.model_dump() for m in datos.historial], contexto)
