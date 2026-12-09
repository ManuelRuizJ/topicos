import calendar
from collections import defaultdict
from datetime import date, timedelta

from sqlmodel import Session, func, select

from app.models import Aportacion, Categoria, Meta, Movimiento, Presupuesto, Recurrente


# ---------- utilidades de fechas ----------

def rango_del_mes(mes: str) -> tuple[date, date]:
    anio, numero = map(int, mes.split("-"))
    inicio = date(anio, numero, 1)
    fin = date(anio + 1, 1, 1) if numero == 12 else date(anio, numero + 1, 1)
    return inicio, fin


def mover_mes(mes: str, delta: int) -> str:
    anio, numero = map(int, mes.split("-"))
    total = anio * 12 + (numero - 1) + delta
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


def dias_del_mes(mes: str) -> int:
    anio, numero = map(int, mes.split("-"))
    return calendar.monthrange(anio, numero)[1]


def dias_transcurridos(mes: str) -> int:
    """Días del mes que ya pasaron (incluyendo hoy). Meses pasados = completos, futuros = 0."""
    inicio, fin = rango_del_mes(mes)
    hoy = date.today()
    if hoy >= fin:
        return dias_del_mes(mes)
    if hoy < inicio:
        return 0
    return hoy.day


def _redondear(valor: float) -> float:
    return round(float(valor), 2)


# ---------- métricas base ----------

def totales_por_tipo(session: Session, usuario_id: int, inicio: date, fin: date) -> tuple[float, float]:
    filas = dict(
        session.exec(
            select(Movimiento.tipo, func.sum(Movimiento.monto))
            .where(
                Movimiento.usuario_id == usuario_id,
                Movimiento.fecha >= inicio,
                Movimiento.fecha < fin,
                Movimiento.tipo.in_(["ingreso", "gasto"]),
            )
            .group_by(Movimiento.tipo)
        ).all()
    )
    return float(filas.get("ingreso", 0)), float(filas.get("gasto", 0))


def gastos_por_categoria(session: Session, usuario_id: int, inicio: date, fin: date) -> list[dict]:
    nombre = func.coalesce(Categoria.nombre, "Sin categoría")
    color = func.coalesce(Categoria.color, "#64748b")
    filas = session.exec(
        select(Movimiento.categoria_id, nombre, color, func.sum(Movimiento.monto))
        .join(Categoria, Movimiento.categoria_id == Categoria.id, isouter=True)
        .where(
            Movimiento.usuario_id == usuario_id,
            Movimiento.fecha >= inicio,
            Movimiento.fecha < fin,
            Movimiento.tipo == "gasto",
        )
        .group_by(Movimiento.categoria_id, nombre, color)
        .order_by(func.sum(Movimiento.monto).desc())
    ).all()
    return [
        {"categoria_id": cid, "categoria": n, "color": c, "total": _redondear(t)}
        for cid, n, c, t in filas
    ]


def deudas_pendientes(session: Session, usuario_id: int) -> dict:
    filas = dict(
        session.exec(
            select(Movimiento.direccion_deuda, func.sum(Movimiento.monto))
            .where(
                Movimiento.usuario_id == usuario_id,
                Movimiento.tipo == "deuda",
                Movimiento.saldada == False,  # noqa: E712
            )
            .group_by(Movimiento.direccion_deuda)
        ).all()
    )
    return {"me_deben": _redondear(filas.get("me_deben", 0)), "debo": _redondear(filas.get("debo", 0))}


def calcular_metricas(session: Session, usuario_id: int, mes: str) -> dict:
    inicio, fin = rango_del_mes(mes)
    ingresos, gastos = totales_por_tipo(session, usuario_id, inicio, fin)
    return {
        "mes": mes,
        "ingresos": _redondear(ingresos),
        "gastos": _redondear(gastos),
        "balance": _redondear(ingresos - gastos),
        "gastos_por_categoria": [
            {"categoria": c["categoria"], "total": c["total"], "color": c["color"]}
            for c in gastos_por_categoria(session, usuario_id, inicio, fin)
        ],
        "deudas": deudas_pendientes(session, usuario_id),
    }


# ---------- tendencias ----------

def tendencia(session: Session, usuario_id: int, hasta: str, meses: int) -> list[dict]:
    desde = mover_mes(hasta, -(meses - 1))
    inicio, _ = rango_del_mes(desde)
    _, fin = rango_del_mes(hasta)
    mes_col = func.to_char(Movimiento.fecha, "YYYY-MM")
    filas = session.exec(
        select(mes_col, Movimiento.tipo, func.sum(Movimiento.monto))
        .where(
            Movimiento.usuario_id == usuario_id,
            Movimiento.fecha >= inicio,
            Movimiento.fecha < fin,
            Movimiento.tipo.in_(["ingreso", "gasto"]),
        )
        .group_by(mes_col, Movimiento.tipo)
    ).all()
    datos: dict[str, dict[str, float]] = defaultdict(lambda: {"ingreso": 0.0, "gasto": 0.0})
    for m, tipo, total in filas:
        datos[m][tipo] = float(total)

    resultado = []
    for i in range(meses):
        m = mover_mes(desde, i)
        ing, gas = datos[m]["ingreso"], datos[m]["gasto"]
        resultado.append({
            "mes": m,
            "ingresos": _redondear(ing),
            "gastos": _redondear(gas),
            "balance": _redondear(ing - gas),
            "tasa_ahorro": round((ing - gas) / ing * 100, 1) if ing > 0 else 0.0,
        })
    return resultado


def serie_diaria(session: Session, usuario_id: int, mes: str) -> list[dict]:
    inicio, fin = rango_del_mes(mes)
    filas = session.exec(
        select(Movimiento.fecha, Movimiento.tipo, func.sum(Movimiento.monto), func.count(Movimiento.id))
        .where(Movimiento.usuario_id == usuario_id, Movimiento.fecha >= inicio, Movimiento.fecha < fin)
        .group_by(Movimiento.fecha, Movimiento.tipo)
    ).all()
    por_dia: dict[date, dict] = defaultdict(lambda: {"ingreso": 0.0, "gasto": 0.0, "n": 0})
    for f, tipo, total, n in filas:
        if tipo in ("ingreso", "gasto"):
            por_dia[f][tipo] += float(total)
        por_dia[f]["n"] += n

    resultado, acumulado = [], 0.0
    for d in range(dias_del_mes(mes)):
        f = inicio + timedelta(days=d)
        dia = por_dia[f]
        acumulado += dia["gasto"]
        resultado.append({
            "fecha": f,
            "ingresos": _redondear(dia["ingreso"]),
            "gastos": _redondear(dia["gasto"]),
            "acumulado_gastos": _redondear(acumulado),
            "movimientos": dia["n"],
        })
    return resultado


def _comparar(nombre: str, color: str, actual: float, anterior: float) -> dict:
    return {
        "categoria": nombre,
        "color": color,
        "actual": _redondear(actual),
        "anterior": _redondear(anterior),
        "diferencia": _redondear(actual - anterior),
        "variacion": round((actual - anterior) / anterior * 100, 1) if anterior else None,
    }


def comparativa(session: Session, usuario_id: int, mes: str) -> dict:
    anterior = mover_mes(mes, -1)
    i1, f1 = rango_del_mes(mes)
    i0, f0 = rango_del_mes(anterior)
    ing1, gas1 = totales_por_tipo(session, usuario_id, i1, f1)
    ing0, gas0 = totales_por_tipo(session, usuario_id, i0, f0)

    actual = {c["categoria"]: c for c in gastos_por_categoria(session, usuario_id, i1, f1)}
    previo = {c["categoria"]: c for c in gastos_por_categoria(session, usuario_id, i0, f0)}
    categorias = [
        _comparar(
            n,
            (actual.get(n) or previo.get(n))["color"],
            actual.get(n, {}).get("total", 0),
            previo.get(n, {}).get("total", 0),
        )
        for n in set(actual) | set(previo)
    ]
    categorias.sort(key=lambda c: abs(c["diferencia"]), reverse=True)
    return {
        "mes": mes,
        "mes_anterior": anterior,
        "ingresos": _comparar("Ingresos", "#4ade80", ing1, ing0),
        "gastos": _comparar("Gastos", "#f87171", gas1, gas0),
        "categorias": categorias,
    }


def top_conceptos(session: Session, usuario_id: int, mes: str, limite: int = 8) -> list[dict]:
    inicio, fin = rango_del_mes(mes)
    concepto = func.lower(func.trim(Movimiento.descripcion))
    filas = session.exec(
        select(concepto, func.count(Movimiento.id), func.sum(Movimiento.monto), func.max(Movimiento.descripcion))
        .where(
            Movimiento.usuario_id == usuario_id,
            Movimiento.fecha >= inicio,
            Movimiento.fecha < fin,
            Movimiento.tipo == "gasto",
        )
        .group_by(concepto)
        .order_by(func.sum(Movimiento.monto).desc())
        .limit(limite)
    ).all()
    return [{"concepto": d, "veces": n, "total": _redondear(t)} for _, n, t, d in filas]


def mapa_semanal(session: Session, usuario_id: int, meses: int = 3) -> list[dict]:
    """Gasto promedio por día de la semana en los últimos N meses."""
    desde = date.today() - timedelta(days=30 * meses)
    filas = session.exec(
        select(Movimiento.fecha, func.sum(Movimiento.monto))
        .where(Movimiento.usuario_id == usuario_id, Movimiento.tipo == "gasto", Movimiento.fecha >= desde)
        .group_by(Movimiento.fecha)
    ).all()
    nombres = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
    totales = [0.0] * 7
    for f, total in filas:
        totales[f.weekday()] += float(total)
    semanas = max(1, (date.today() - desde).days / 7)
    return [{"dia": nombres[i], "promedio": _redondear(totales[i] / semanas), "total": _redondear(totales[i])} for i in range(7)]


# ---------- presupuestos ----------

def estado_presupuestos(session: Session, usuario_id: int, mes: str) -> list[dict]:
    inicio, fin = rango_del_mes(mes)
    gastado = {c["categoria_id"]: c["total"] for c in gastos_por_categoria(session, usuario_id, inicio, fin)}
    filas = session.exec(
        select(Presupuesto, Categoria)
        .join(Categoria, Presupuesto.categoria_id == Categoria.id)
        .where(Presupuesto.usuario_id == usuario_id, Presupuesto.mes == mes)
        .order_by(Categoria.nombre)
    ).all()
    transcurridos = dias_transcurridos(mes)
    total_dias = dias_del_mes(mes)
    resultado = []
    for p, c in filas:
        limite = float(p.limite)
        g = gastado.get(c.id, 0.0)
        porcentaje = round(g / limite * 100, 1)
        proyeccion = g / transcurridos * total_dias if transcurridos else 0.0
        proyecta_exceso = transcurridos >= 7 and proyeccion > limite  # la primera semana extrapola demasiado
        estado = "excedido" if g > limite else "alerta" if porcentaje >= 80 or proyecta_exceso else "ok"
        resultado.append({
            "id": p.id,
            "categoria_id": c.id,
            "categoria": c.nombre,
            "color": c.color,
            "icono": c.icono,
            "mes": p.mes,
            "limite": _redondear(limite),
            "gastado": _redondear(g),
            "restante": _redondear(limite - g),
            "porcentaje": porcentaje,
            "estado": estado,
            "proyeccion": _redondear(proyeccion),
        })
    return resultado


# ---------- metas ----------

def estado_meta(session: Session, meta: Meta) -> dict:
    ahorrado = float(
        session.exec(select(func.coalesce(func.sum(Aportacion.monto), 0)).where(Aportacion.meta_id == meta.id)).one()
    )
    objetivo = float(meta.objetivo)
    restante = max(0.0, objetivo - ahorrado)
    dias = (meta.fecha_limite - date.today()).days if meta.fecha_limite else None
    sugerido = None
    if dias is not None and restante > 0:
        meses = max(1, round(dias / 30.4)) if dias > 0 else 1
        sugerido = _redondear(restante / meses)
    return {
        "id": meta.id,
        "nombre": meta.nombre,
        "objetivo": _redondear(objetivo),
        "ahorrado": _redondear(ahorrado),
        "restante": _redondear(restante),
        "porcentaje": round(min(100.0, ahorrado / objetivo * 100), 1),
        "completada": ahorrado >= objetivo,
        "fecha_limite": meta.fecha_limite,
        "dias_restantes": dias,
        "aporte_mensual_sugerido": sugerido,
        "color": meta.color,
        "icono": meta.icono,
        "creado_en": meta.creado_en,
    }


def metas_del_usuario(session: Session, usuario_id: int) -> list[dict]:
    metas = session.exec(select(Meta).where(Meta.usuario_id == usuario_id).order_by(Meta.creado_en)).all()
    return [estado_meta(session, m) for m in metas]


# ---------- recurrentes ----------

def fecha_en_mes(mes: str, dia: int) -> date:
    inicio, _ = rango_del_mes(mes)
    return inicio.replace(day=min(dia, dias_del_mes(mes)))


def estado_recurrente(r: Recurrente, mes: str) -> dict:
    aplicado = r.ultimo_mes_aplicado is not None and r.ultimo_mes_aplicado >= mes
    hoy = date.today()
    proxima = fecha_en_mes(mes if not aplicado else mover_mes(mes, 1), r.dia)
    return {
        "id": r.id,
        "tipo": r.tipo,
        "monto": float(r.monto),
        "descripcion": r.descripcion,
        "categoria_id": r.categoria_id,
        "dia": r.dia,
        "activo": r.activo,
        "ultimo_mes_aplicado": r.ultimo_mes_aplicado,
        "aplicado_este_mes": aplicado,
        "proxima_fecha": proxima,
        "vencido": r.activo and not aplicado and proxima <= hoy,
    }


def recurrentes_pendientes(session: Session, usuario_id: int, mes: str, tipo: str = "gasto") -> float:
    filas = session.exec(
        select(Recurrente).where(Recurrente.usuario_id == usuario_id, Recurrente.activo == True, Recurrente.tipo == tipo)  # noqa: E712
    ).all()
    return sum(float(r.monto) for r in filas if not (r.ultimo_mes_aplicado and r.ultimo_mes_aplicado >= mes))


# ---------- pronóstico y salud ----------

def _gasto_variable(session: Session, usuario_id: int, inicio: date, fin: date) -> float:
    """Gastos que no vienen de un recurrente (los fijos se proyectan aparte)."""
    return float(
        session.exec(
            select(func.coalesce(func.sum(Movimiento.monto), 0)).where(
                Movimiento.usuario_id == usuario_id,
                Movimiento.tipo == "gasto",
                Movimiento.recurrente_id == None,  # noqa: E711
                Movimiento.fecha >= inicio,
                Movimiento.fecha < fin,
            )
        ).one()
    )


def pronostico(session: Session, usuario_id: int, mes: str) -> dict:
    inicio, fin = rango_del_mes(mes)
    ingresos, gastos = totales_por_tipo(session, usuario_id, inicio, fin)
    transcurridos = dias_transcurridos(mes)
    total = dias_del_mes(mes)
    restantes = total - transcurridos
    pendientes = recurrentes_pendientes(session, usuario_id, mes) if restantes > 0 else 0.0
    ingresos_fijos = recurrentes_pendientes(session, usuario_id, mes, "ingreso") if restantes > 0 else 0.0

    # ritmo diario del gasto variable: el del mes, mezclado con el histórico cuando van pocos días
    ritmo_mes = _gasto_variable(session, usuario_id, inicio, fin) / transcurridos if transcurridos else 0.0
    historico, meses_con_datos = 0.0, 0
    for i in range(1, 4):
        i0, f0 = rango_del_mes(mover_mes(mes, -i))
        g = _gasto_variable(session, usuario_id, i0, f0)
        if g > 0:
            historico += g / dias_del_mes(mover_mes(mes, -i))
            meses_con_datos += 1
    ritmo_hist = historico / meses_con_datos if meses_con_datos else ritmo_mes
    peso = min(1.0, transcurridos / 15)  # a partir del día 15 manda el mes actual
    ritmo = peso * ritmo_mes + (1 - peso) * ritmo_hist

    proyectados = gastos + ritmo * restantes + pendientes
    presupuesto = session.exec(
        select(func.sum(Presupuesto.limite)).where(Presupuesto.usuario_id == usuario_id, Presupuesto.mes == mes)
    ).one()
    return {
        "mes": mes,
        "dias_transcurridos": transcurridos,
        "dias_del_mes": total,
        "gastos_a_la_fecha": _redondear(gastos),
        "ingresos_a_la_fecha": _redondear(ingresos),
        "promedio_diario": _redondear(ritmo),
        "recurrentes_pendientes": _redondear(pendientes),
        "gastos_proyectados": _redondear(proyectados),
        "ingresos_proyectados": _redondear(ingresos + ingresos_fijos),
        "balance_proyectado": _redondear(ingresos + ingresos_fijos - proyectados),
        "presupuesto_total": _redondear(presupuesto) if presupuesto else None,
    }


NIVELES = [(85, "excelente"), (70, "saludable"), (50, "estable"), (30, "en riesgo"), (0, "crítico")]


def salud_financiera(session: Session, usuario_id: int, mes: str) -> dict:
    metricas = calcular_metricas(session, usuario_id, mes)
    ing, gas = metricas["ingresos"], metricas["gastos"]
    componentes = []

    # 1. Tasa de ahorro (35 pts): 20% o más = completo
    tasa = (ing - gas) / ing if ing > 0 else (-1 if gas > 0 else 0)
    pts = max(0.0, min(35.0, tasa / 0.20 * 35))
    componentes.append({
        "nombre": "Ahorro",
        "puntos": round(pts, 1),
        "maximo": 35,
        "detalle": f"Ahorras el {tasa:.0%} de tus ingresos (meta: 20%)." if ing > 0 else "Sin ingresos registrados este mes.",
    })

    # 2. Presupuestos (25 pts)
    pres = estado_presupuestos(session, usuario_id, mes)
    if pres:
        ok = sum(1 for p in pres if p["estado"] != "excedido")
        pts = 25 * ok / len(pres)
        detalle = f"{ok} de {len(pres)} presupuestos dentro del límite."
    else:
        pts, detalle = 10.0, "Define presupuestos por categoría para controlar tu gasto."
    componentes.append({"nombre": "Presupuestos", "puntos": round(pts, 1), "maximo": 25, "detalle": detalle})

    # 3. Deudas (20 pts): lo que debes contra tus ingresos
    debo = metricas["deudas"]["debo"]
    ratio = debo / ing if ing > 0 else (1 if debo > 0 else 0)
    pts = max(0.0, 20 * (1 - min(1.0, ratio / 0.5)))
    componentes.append({
        "nombre": "Deudas",
        "puntos": round(pts, 1),
        "maximo": 20,
        "detalle": "No debes dinero." if debo == 0 else f"Debes ${debo:,.2f} ({ratio:.0%} de tus ingresos del mes).",
    })

    # 4. Metas (10 pts)
    metas = metas_del_usuario(session, usuario_id)
    if metas:
        avance = sum(m["porcentaje"] for m in metas) / len(metas)
        pts = 4 + 6 * avance / 100
        detalle = f"Avance promedio de tus metas: {avance:.0f}%."
    else:
        pts, detalle = 0.0, "Crea una meta de ahorro para empezar a sumar."
    componentes.append({"nombre": "Metas", "puntos": round(pts, 1), "maximo": 10, "detalle": detalle})

    # 5. Constancia (10 pts): días con registros en el mes
    dias_activos = session.exec(
        select(func.count(func.distinct(Movimiento.fecha))).where(
            Movimiento.usuario_id == usuario_id,
            Movimiento.fecha >= rango_del_mes(mes)[0],
            Movimiento.fecha < rango_del_mes(mes)[1],
        )
    ).one()
    transcurridos = max(1, dias_transcurridos(mes))
    pts = min(10.0, dias_activos / transcurridos * 10 / 0.4)
    componentes.append({
        "nombre": "Constancia",
        "puntos": round(pts, 1),
        "maximo": 10,
        "detalle": f"Registraste movimientos en {dias_activos} de {transcurridos} días.",
    })

    puntaje = round(sum(c["puntos"] for c in componentes))
    nivel = next(n for umbral, n in NIVELES if puntaje >= umbral)
    return {"mes": mes, "puntaje": puntaje, "nivel": nivel, "componentes": componentes}


# ---------- deudas por persona ----------

def deudas_por_persona(session: Session, usuario_id: int) -> list[dict]:
    movimientos = session.exec(
        select(Movimiento)
        .where(Movimiento.usuario_id == usuario_id, Movimiento.tipo == "deuda", Movimiento.saldada == False)  # noqa: E712
        .order_by(Movimiento.fecha)
    ).all()
    grupos: dict[tuple[str, str], list[Movimiento]] = defaultdict(list)
    for m in movimientos:
        grupos[((m.contraparte or "Sin nombre").strip(), m.direccion_deuda or "me_deben")].append(m)
    hoy = date.today()
    resultado = [
        {
            "contraparte": persona,
            "direccion_deuda": direccion,
            "total": _redondear(sum(float(m.monto) for m in ms)),
            "cantidad": len(ms),
            "mas_antigua": ms[0].fecha,
            "dias": (hoy - ms[0].fecha).days,
            "movimientos": ms,
        }
        for (persona, direccion), ms in grupos.items()
    ]
    resultado.sort(key=lambda d: d["total"], reverse=True)
    return resultado


# ---------- alertas ----------

def alertas(session: Session, usuario_id: int, mes: str) -> list[dict]:
    lista = []
    for p in estado_presupuestos(session, usuario_id, mes):
        if p["estado"] == "excedido":
            lista.append({
                "tipo": "presupuesto", "severidad": "peligro",
                "titulo": f"Presupuesto de {p['categoria']} excedido",
                "detalle": f"Llevas ${p['gastado']:,.2f} de ${p['limite']:,.2f} ({p['porcentaje']:.0f}%).",
                "enlace": "/presupuestos",
            })
        elif p["estado"] == "alerta":
            lista.append({
                "tipo": "presupuesto", "severidad": "aviso",
                "titulo": f"{p['categoria']} cerca del límite",
                "detalle": f"Vas en {p['porcentaje']:.0f}% y a este ritmo cerrarías en ${p['proyeccion']:,.2f}.",
                "enlace": "/presupuestos",
            })

    for d in deudas_por_persona(session, usuario_id):
        if d["dias"] >= 14:
            quien = f"{d['contraparte']} te debe" if d["direccion_deuda"] == "me_deben" else f"Le debes a {d['contraparte']}"
            lista.append({
                "tipo": "deuda", "severidad": "aviso" if d["direccion_deuda"] == "me_deben" else "peligro",
                "titulo": f"{quien} ${d['total']:,.2f}",
                "detalle": f"Pendiente desde hace {d['dias']} días.",
                "enlace": "/deudas",
            })

    recurrentes = session.exec(select(Recurrente).where(Recurrente.usuario_id == usuario_id, Recurrente.activo == True)).all()  # noqa: E712
    vencidos = [r for r in recurrentes if estado_recurrente(r, mes)["vencido"]]
    if vencidos:
        lista.append({
            "tipo": "recurrente", "severidad": "info",
            "titulo": f"{len(vencidos)} pago{'s' if len(vencidos) > 1 else ''} recurrente{'s' if len(vencidos) > 1 else ''} por registrar",
            "detalle": ", ".join(r.descripcion for r in vencidos[:3]),
            "enlace": "/recurrentes",
        })

    for m in metas_del_usuario(session, usuario_id):
        if m["dias_restantes"] is not None and 0 <= m["dias_restantes"] <= 30 and not m["completada"]:
            lista.append({
                "tipo": "meta", "severidad": "info",
                "titulo": f"Tu meta «{m['nombre']}» vence en {m['dias_restantes']} días",
                "detalle": f"Te faltan ${m['restante']:,.2f} ({100 - m['porcentaje']:.0f}%).",
                "enlace": "/metas",
            })

    p = pronostico(session, usuario_id, mes)
    if p["dias_transcurridos"] >= 5 and p["ingresos_a_la_fecha"] > 0 and p["balance_proyectado"] < 0:
        lista.append({
            "tipo": "pronostico", "severidad": "aviso",
            "titulo": "Podrías cerrar el mes en negativo",
            "detalle": f"Balance proyectado: ${p['balance_proyectado']:,.2f}. Reduce gastos variables.",
            "enlace": "/analitica",
        })

    orden = {"peligro": 0, "aviso": 1, "info": 2}
    lista.sort(key=lambda a: orden[a["severidad"]])
    return lista
