import random
from datetime import date, timedelta
from decimal import Decimal

from fastapi import APIRouter
from sqlmodel import delete, select

from app.database import SessionDep
from app.dependencies import UsuarioActual, categorias_del_usuario, mes_actual
from app.models import Aportacion, Meta, Movimiento, Presupuesto, Recomendacion, Recurrente
from app.services.analitica import fecha_en_mes, mover_mes

router = APIRouter(prefix="/demo", tags=["Demo"])

GASTOS = {
    "Comida": [("Café en la Ibero", 45, 85), ("Comida en la cafetería", 90, 160), ("Tacos con amigos", 120, 260), ("Súper de la semana", 280, 480), ("Antojo de la tarde", 35, 90)],
    "Transporte": [("Uber a la uni", 70, 140), ("Gasolina", 200, 350), ("Didi de regreso", 60, 120)],
    "Escuela": [("Copias e impresiones", 25, 80), ("Libro de cálculo", 300, 450), ("Material de laboratorio", 150, 300)],
    "Entretenimiento": [("Cine", 90, 180), ("Salida al bar", 180, 350), ("Streaming de película", 60, 120)],
    "Salud": [("Farmacia", 80, 250)],
    "Servicios": [("Recarga de celular", 100, 200)],
}
AMIGOS = ["Luis", "Sofía", "Mariana", "Diego", "Andrea"]


@router.post("/seed", summary="Borrar mis datos y cargar 4 meses de datos de ejemplo")
def cargar_demo(usuario: UsuarioActual, session: SessionDep):
    uid = usuario.id
    metas_ids = session.exec(select(Meta.id).where(Meta.usuario_id == uid)).all()
    if metas_ids:
        session.exec(delete(Aportacion).where(Aportacion.meta_id.in_(metas_ids)))
    for modelo in (Movimiento, Presupuesto, Meta, Recomendacion, Recurrente):
        session.exec(delete(modelo).where(modelo.usuario_id == uid))
    session.commit()

    rnd = random.Random(uid)
    cats = {(c.nombre, c.tipo): c.id for c in categorias_del_usuario(session, uid)}
    hoy = date.today()
    actual = mes_actual()
    movimientos: list[Movimiento] = []

    def mov(tipo, monto, descripcion, fecha, categoria=None, **extra):
        movimientos.append(Movimiento(
            usuario_id=uid, tipo=tipo, monto=Decimal(str(round(monto, 2))), descripcion=descripcion,
            categoria_id=cats.get((categoria, tipo)) if categoria else None, fecha=fecha, **extra,
        ))

    recurrentes = [
        Recurrente(usuario_id=uid, tipo="ingreso", monto=Decimal("4000"), descripcion="Mesada", categoria_id=cats.get(("Mesada", "ingreso")), dia=1),
        Recurrente(usuario_id=uid, tipo="ingreso", monto=Decimal("2800"), descripcion="Beca Ibero", categoria_id=cats.get(("Beca", "ingreso")), dia=5),
        Recurrente(usuario_id=uid, tipo="gasto", monto=Decimal("139"), descripcion="Spotify + Netflix", categoria_id=cats.get(("Entretenimiento", "gasto")), dia=12),
        Recurrente(usuario_id=uid, tipo="gasto", monto=Decimal("450"), descripcion="Gimnasio", categoria_id=cats.get(("Salud", "gasto")), dia=3),
        Recurrente(usuario_id=uid, tipo="gasto", monto=Decimal("249"), descripcion="Plan de celular", categoria_id=cats.get(("Servicios", "gasto")), dia=20),
    ]
    session.add_all(recurrentes)
    session.flush()

    for atras in range(3, -1, -1):
        mes = mover_mes(actual, -atras)
        inicio = fecha_en_mes(mes, 1)
        ultimo = hoy if atras == 0 else fecha_en_mes(mover_mes(mes, 1), 1) - timedelta(days=1)
        for r in recurrentes:
            f = fecha_en_mes(mes, r.dia)
            if f <= ultimo:
                movimientos.append(Movimiento(
                    usuario_id=uid, recurrente_id=r.id, tipo=r.tipo, monto=r.monto,
                    descripcion=r.descripcion, categoria_id=r.categoria_id, fecha=f,
                ))
                r.ultimo_mes_aplicado = mes
        if rnd.random() < 0.7:
            mov("ingreso", rnd.choice([800, 1200, 1500]), "Freelance de diseño", inicio + timedelta(days=rnd.randint(8, 25)), "Trabajo")
        # gasto un poco mayor en los meses recientes para que la tendencia cuente una historia
        intensidad = 1 + (3 - atras) * 0.08
        d = inicio
        while d <= ultimo:
            for _ in range(rnd.choices([0, 1, 2, 3], weights=[4, 5, 2, 0.4])[0]):
                categoria = rnd.choices(list(GASTOS), weights=[9, 5, 2, 2, 1, 1])[0]
                desc, lo, hi = rnd.choice(GASTOS[categoria])
                mov("gasto", rnd.uniform(lo, hi) * intensidad, desc, d, categoria)
            d += timedelta(days=1)

    deudas = [
        ("me_deben", "Luis", 200, 3, False), ("me_deben", "Sofía", 350, 18, False), ("me_deben", "Diego", 150, 40, True),
        ("debo", "Mariana", 280, 9, False), ("debo", "Andrea", 500, 25, True), ("me_deben", "Luis", 120, 21, False),
    ]
    for direccion, persona, monto, dias, saldada in deudas:
        frase = f"Le presté {monto} a {persona}" if direccion == "me_deben" else f"{persona} me prestó {monto}"
        mov("deuda", monto, frase, hoy - timedelta(days=dias), contraparte=persona, direccion_deuda=direccion,
            saldada=saldada, texto_original=frase)
    session.add_all(movimientos)

    limites = {"Comida": 3200, "Transporte": 1300, "Entretenimiento": 900, "Escuela": 700, "Salud": 700}
    for atras in (1, 0):
        for nombre, limite in limites.items():
            if (nombre, "gasto") in cats:
                session.add(Presupuesto(usuario_id=uid, categoria_id=cats[(nombre, "gasto")], mes=mover_mes(actual, -atras), limite=Decimal(limite)))

    metas = [
        ("Laptop nueva", 18000, 150, "#38bdf8", "laptop", [2500, 1800, 2000, 1500]),
        ("Viaje a Oaxaca", 6000, 75, "#f472b6", "plane", [1200, 900, 700]),
        ("Fondo de emergencia", 5000, None, "#4ade80", "shield", [1000, 1000, 1000, 800, 500]),
    ]
    for nombre, objetivo, dias, color, icono, aportes in metas:
        meta = Meta(usuario_id=uid, nombre=nombre, objetivo=Decimal(objetivo), color=color, icono=icono,
                    fecha_limite=hoy + timedelta(days=dias) if dias else None)
        session.add(meta)
        session.flush()
        for i, monto in enumerate(aportes):
            session.add(Aportacion(meta_id=meta.id, monto=Decimal(monto), fecha=hoy - timedelta(days=25 * (len(aportes) - i)), nota="Aportación mensual"))

    session.commit()
    return {"movimientos": len(movimientos), "recurrentes": len(recurrentes), "metas": len(metas), "presupuestos": len(limites) * 2}
