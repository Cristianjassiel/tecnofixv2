"""Reglas del dashboard y de los reportes (documento técnico, sección 11).

Aquí se deciden los periodos, qué recibe cada rol y cómo se calcula cada
indicador; las cuentas sobre la base las hace ``selectors``. Nada de HTTP: la
única escritura es el evento ``reporte_exportado`` de la bitácora de seguridad.

Reglas de cálculo (11.1):

- Los días se cuentan en hora de México (``TIME_ZONE``). Un periodo va del
  primer día a hoy, los dos incluidos: ``7d`` y ``30d`` son los últimos 7 y 30
  días; ``mes`` y ``anio``, el mes y el año calendario en curso.
- ``variacion`` = (valor del periodo − valor del periodo anterior) ÷ valor del
  periodo anterior, con 4 decimales. El periodo anterior tiene los mismos días
  y termina justo antes de que empiece el actual. Es ``null`` si el indicador
  no tiene periodo, si no hay valor anterior o si el anterior es cero.
- Solo llevan variación los indicadores que cuentan hechos de un periodo
  (``ingresos``, ``tiempoPromedio``, ``calificacionPromedio``,
  ``recibidasHoy``, ``cobradoHoy``, ``terminadasEnPeriodo``). Los que cuentan
  existencias del momento (``ordenesAbiertas``, ``cotizacionesPendientes``,
  ``listasParaEntregar``, ``fechaVencida``, ``misAbiertas``, ``misUrgentes``,
  ``porDiagnosticar``, ``enReparacion``) siempre la tienen en ``null``
  (decisión del encargado tras QA B4).
- Un valor que no se puede calcular (un promedio sin datos) es ``null``; un
  conteo o una suma sin datos es 0.
"""

import calendar
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.utils import timezone

from apps.catalogo.models import TipoEquipo
from apps.core.auditoria import registrar_auditoria
from apps.core.errores import SinPermiso
from apps.core.models import AccionAuditoria
from apps.cuentas.models import Rol, rol_de
from apps.ordenes.models import CategoriaFalla, Estado, MetodoPago
from apps.ordenes.selectors import ordenes_visibles

from . import exportar
from . import selectors as consultas

PERIODOS = ("7d", "30d", "mes", "anio")
PERIODO_POR_DEFECTO = "mes"
FORMATOS = ("json", "xlsx", "pdf")
RANGO_MAXIMO_EN_DIAS = 366
LIMITE_DE_ACTIVIDAD = 10

DOS_DECIMALES = Decimal("0.01")
SEGUNDOS_POR_DIA = 86400


# ---------------------------------------------------------------------------
# Rangos de fechas
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Rango:
    """Días de ``desde`` a ``hasta``, los dos incluidos, en hora de México."""

    desde: date
    hasta: date

    @property
    def inicio(self):
        """Primer instante del rango, con zona."""
        return _inicio_del_dia(self.desde)

    @property
    def fin(self):
        """Primer instante después del rango (excluido), con zona."""
        return _inicio_del_dia(self.hasta + timedelta(days=1))

    @property
    def dias(self):
        return (self.hasta - self.desde).days + 1

    def anterior(self):
        """Mismo número de días, justo antes de este rango."""
        hasta = self.desde - timedelta(days=1)
        return Rango(hasta - timedelta(days=self.dias - 1), hasta)

    def fechas(self):
        """Cada día del rango, en orden."""
        return [self.desde + timedelta(days=dia) for dia in range(self.dias)]


def _inicio_del_dia(dia):
    return timezone.make_aware(datetime.combine(dia, time.min))


def rango_de_periodo(periodo, hoy=None):
    """Rango del periodo del dashboard, de su primer día a hoy."""
    hoy = hoy or timezone.localdate()
    if periodo == "7d":
        desde = hoy - timedelta(days=6)
    elif periodo == "30d":
        desde = hoy - timedelta(days=29)
    elif periodo == "mes":
        desde = hoy.replace(day=1)
    elif periodo == "anio":
        desde = hoy.replace(month=1, day=1)
    else:
        raise ValueError(f"Periodo desconocido: {periodo}")
    return Rango(desde, hoy)


def rango_de_reporte(desde=None, hasta=None, hoy=None):
    """Rango de un reporte. Por defecto, el mes actual: del día 1 a hoy.

    Sin ``hasta`` se usa hoy; sin ``desde``, el primer día del mes de ``hasta``.
    """
    hoy = hoy or timezone.localdate()
    hasta = hasta or hoy
    desde = desde or hasta.replace(day=1)
    return Rango(desde, hasta)


# Último día que se puede pedir: el rango termina en el primer instante del día
# siguiente (``Rango.fin``) y ``date`` no llega más allá del 31/12/9999.
FECHA_MAXIMA = date.max - timedelta(days=1)


def error_de_fecha(fecha):
    """Mensaje de error de una fecha de un reporte, o ``None`` si se puede usar."""
    if fecha > FECHA_MAXIMA:
        return f"Escribe una fecha anterior al {date.max:%d/%m/%Y}."
    return None


def error_del_rango(rango):
    """Mensaje de error del rango de un reporte, o ``None`` si es válido (11.2)."""
    if rango.hasta < rango.desde:
        return "La fecha final no puede ser anterior a la inicial."
    if rango.dias > RANGO_MAXIMO_EN_DIAS:
        return f"El periodo no puede pasar de {RANGO_MAXIMO_EN_DIAS} días."
    return None


# ---------------------------------------------------------------------------
# Conversión de valores
# ---------------------------------------------------------------------------


def _pesos(valor):
    """Decimal de dinero con 2 decimales (0 si no hay)."""
    return (valor or Decimal(0)).quantize(DOS_DECIMALES)


def _dias(duracion):
    """Duración promedio en días con 1 decimal, o ``None`` si no hay datos."""
    if duracion is None:
        return None
    return round(duracion.total_seconds() / SEGUNDOS_POR_DIA, 1)


def _un_decimal(valor):
    return None if valor is None else round(float(valor), 1)


def variacion(actual, anterior):
    """(actual − anterior) ÷ anterior con 4 decimales; ``None`` si no aplica."""
    if actual is None or anterior is None or anterior == 0:
        return None
    return round((float(actual) - float(anterior)) / float(anterior), 4)


def _nombre(fila, prefijo=""):
    nombre = f"{fila[f'{prefijo}first_name']} {fila[f'{prefijo}last_name']}".strip()
    return nombre or fila[f"{prefijo}username"]


# ---------------------------------------------------------------------------
# Resumen del dashboard (11.1)
# ---------------------------------------------------------------------------

SIN_PERIODO = object()

ETIQUETAS = {
    "ordenesAbiertas": "Órdenes abiertas",
    "ingresos": "Ingresos",
    "tiempoPromedio": "Tiempo promedio de reparación",
    "calificacionPromedio": "Calificación promedio",
    "cotizacionesPendientes": "Cotizaciones sin respuesta",
    "listasParaEntregar": "Listas para entregar",
    "fechaVencida": "Con fecha de entrega vencida",
    "recibidasHoy": "Recibidas hoy",
    "cobradoHoy": "Cobrado hoy",
    "misAbiertas": "Mis órdenes abiertas",
    "misUrgentes": "Mis órdenes urgentes",
    "porDiagnosticar": "Por diagnosticar",
    "enReparacion": "En reparación",
    "terminadasEnPeriodo": "Terminadas en el periodo",
}

# Indicadores de cada rol, en el orden de la tabla 11.1.
INDICADORES_POR_ROL = {
    Rol.ADMINISTRADOR: (
        "ordenesAbiertas",
        "ingresos",
        "tiempoPromedio",
        "calificacionPromedio",
        "cotizacionesPendientes",
    ),
    Rol.RECEPCIONISTA: (
        "listasParaEntregar",
        "cotizacionesPendientes",
        "fechaVencida",
        "recibidasHoy",
        "cobradoHoy",
    ),
    Rol.TECNICO: (
        "misAbiertas",
        "misUrgentes",
        "porDiagnosticar",
        "enReparacion",
        "terminadasEnPeriodo",
    ),
}


def _indicador(identificador, valor, unidad, anterior=SIN_PERIODO):
    return {
        "id": identificador,
        "etiqueta": ETIQUETAS[identificador],
        "valor": valor,
        "unidad": unidad,
        "variacion": None if anterior is SIN_PERIODO else variacion(valor, anterior),
    }


def _conteo(identificador, valor, anterior=SIN_PERIODO):
    return _indicador(identificador, valor, "ordenes", anterior)


def _dinero(identificador, actual, anterior):
    return _indicador(
        identificador, float(_pesos(actual)), "mxn", float(_pesos(anterior))
    )


def _indicadores_del_administrador(consulta, rango, hoy):
    anterior = rango.anterior()
    datos = consultas.resumir_ordenes(
        consulta,
        abiertas=consultas.contar_abiertas(),
        ingresos=consultas.sumar_cobrado(rango),
        ingresos_antes=consultas.sumar_cobrado(anterior),
        tiempo=consultas.promediar_duracion(rango),
        tiempo_antes=consultas.promediar_duracion(anterior),
        cotizaciones=consultas.contar_cotizaciones_pendientes(),
    )
    calificaciones = consultas.promediar_calificaciones(
        consulta, actual=rango, anterior=anterior
    )
    return [
        # Existencias del momento: sin variación.
        _conteo("ordenesAbiertas", datos["abiertas"]),
        _dinero("ingresos", datos["ingresos"], datos["ingresos_antes"]),
        _indicador(
            "tiempoPromedio",
            _dias(datos["tiempo"]),
            "dias",
            _dias(datos["tiempo_antes"]),
        ),
        _indicador(
            "calificacionPromedio",
            _un_decimal(calificaciones["actual"]),
            "estrellas",
            _un_decimal(calificaciones["anterior"]),
        ),
        _conteo("cotizacionesPendientes", datos["cotizaciones"]),
    ]


def _indicadores_de_recepcion(consulta, rango, hoy):
    # Los de «hoy» no dependen del periodo: comparan hoy contra ayer.
    de_hoy = Rango(hoy, hoy)
    de_ayer = de_hoy.anterior()
    datos = consultas.resumir_ordenes(
        consulta,
        listas=consultas.contar_en_estados(Estado.TERMINADO, Estado.RECHAZADO),
        cotizaciones=consultas.contar_cotizaciones_pendientes(),
        vencidas=consultas.contar_vencidas(hoy),
        recibidas_hoy=consultas.contar_recibidas(de_hoy),
        recibidas_ayer=consultas.contar_recibidas(de_ayer),
        cobrado_hoy=consultas.sumar_cobrado(de_hoy),
        cobrado_ayer=consultas.sumar_cobrado(de_ayer),
    )
    return [
        _conteo("listasParaEntregar", datos["listas"]),
        _conteo("cotizacionesPendientes", datos["cotizaciones"]),
        _conteo("fechaVencida", datos["vencidas"]),
        _conteo("recibidasHoy", datos["recibidas_hoy"], datos["recibidas_ayer"]),
        _dinero("cobradoHoy", datos["cobrado_hoy"], datos["cobrado_ayer"]),
    ]


def _indicadores_del_tecnico(consulta, rango, hoy):
    anterior = rango.anterior()
    datos = consultas.resumir_ordenes(
        consulta,
        abiertas=consultas.contar_abiertas(),
        urgentes=consultas.contar_urgentes_abiertas(),
        por_diagnosticar=consultas.contar_en_estados(
            Estado.RECIBIDO, Estado.DIAGNOSTICO
        ),
        en_reparacion=consultas.contar_en_estados(Estado.ARREGLANDO),
    )
    terminadas = consultas.contar_terminadas(consulta, actual=rango, anterior=anterior)
    return [
        _conteo("misAbiertas", datos["abiertas"]),
        _conteo("misUrgentes", datos["urgentes"]),
        _conteo("porDiagnosticar", datos["por_diagnosticar"]),
        _conteo("enReparacion", datos["en_reparacion"]),
        _conteo("terminadasEnPeriodo", terminadas["actual"], terminadas["anterior"]),
    ]


CALCULO_POR_ROL = {
    Rol.ADMINISTRADOR: _indicadores_del_administrador,
    Rol.RECEPCIONISTA: _indicadores_de_recepcion,
    Rol.TECNICO: _indicadores_del_tecnico,
}


def _serie_ordenes_por_estado(consulta, rango):
    """Las 8 opciones de estado, de mayor a menor (empates en el orden del flujo)."""
    conteos = consultas.ordenes_por_estado(consulta, rango)
    serie = [
        {
            "estado": estado.value,
            "etiqueta": estado.label,
            "valor": conteos.get(estado, 0),
        }
        for estado in Estado
    ]
    return sorted(serie, key=lambda punto: -punto["valor"])


def _series(rol, consulta, rango):
    series = {}
    if rol == Rol.ADMINISTRADOR:
        recibidas = consultas.ordenes_por_dia(consulta, rango)
        cobrado = consultas.cobrado_por_dia(consulta, rango)
        series["ordenes_por_dia"] = [
            {"fecha": dia, "valor": recibidas.get(dia, 0)} for dia in rango.fechas()
        ]
        series["ingresos_por_dia"] = [
            {"fecha": dia, "valor": _total_del_dia(cobrado.get(dia))}
            for dia in rango.fechas()
        ]
    series["ordenes_por_estado"] = _serie_ordenes_por_estado(consulta, rango)
    return series


def _total_del_dia(cobrado):
    if cobrado is None:
        return 0.0
    return float(_pesos(cobrado["reparaciones"] + cobrado["diagnosticos"]))


def _actividad(consulta):
    return [
        {
            "folio": cambio["orden__folio"],
            "estado_nuevo": cambio["estado_nuevo"],
            "usuario": _nombre(cambio, "usuario__"),
            "fecha": cambio["fecha"],
        }
        for cambio in consultas.actividad_reciente(consulta, LIMITE_DE_ACTIVIDAD)
    ]


def resumen_del_dashboard(usuario, periodo=PERIODO_POR_DEFECTO, hoy=None):
    """Resumen del dashboard con la forma de 11.1, solo con lo del rol del usuario.

    Todo sale de las órdenes que el usuario puede ver: el técnico, solo de las
    suyas. El cliente (y quien no tenga rol) no tiene dashboard: ``SinPermiso``.
    """
    rol = rol_de(usuario)
    if rol not in CALCULO_POR_ROL:
        raise SinPermiso()
    hoy = hoy or timezone.localdate()
    rango = rango_de_periodo(periodo, hoy)
    consulta = ordenes_visibles(usuario)
    return {
        "indicadores": CALCULO_POR_ROL[rol](consulta, rango, hoy),
        "series": _series(rol, consulta, rango),
        "actividad_reciente": _actividad(consulta),
        "actualizado_en": timezone.localtime(),
    }


# ---------------------------------------------------------------------------
# Reportes (11.2)
# ---------------------------------------------------------------------------


def _persona(fila):
    return {"id": fila["tecnico"], "nombre": _nombre(fila, "tecnico__")}


def reporte_ordenes_por_tecnico(consulta, rango):
    filas = [
        {
            "tecnico": _persona(fila),
            "recibidas": fila["recibidas"],
            "terminadas": fila["terminadas"],
            "entregadas": fila["entregadas"],
            "abiertas": fila["abiertas"],
        }
        for fila in consultas.ordenes_por_tecnico(consulta, rango)
    ]
    # Los técnicos activos sin movimiento también aparecen, en ceros.
    con_movimiento = [fila["tecnico"]["id"] for fila in filas]
    for tecnico in consultas.tecnicos_activos(excluir=con_movimiento):
        filas.append(
            {
                "tecnico": {"id": tecnico["id"], "nombre": _nombre(tecnico)},
                "recibidas": 0,
                "terminadas": 0,
                "entregadas": 0,
                "abiertas": 0,
            }
        )
    filas.sort(
        key=lambda fila: (fila["tecnico"]["nombre"].lower(), fila["tecnico"]["id"])
    )
    return {"desde": rango.desde, "hasta": rango.hasta, "filas": filas}


def reporte_tiempo_promedio(consulta, rango):
    por_tipo = [
        {
            "tipo_equipo": fila["equipo__tipo"],
            "dias_promedio": _dias(fila["promedio"]),
            "ordenes": fila["ordenes"],
        }
        for fila in consultas.tiempo_por_tipo_de_equipo(consulta, rango)
    ]
    por_tecnico = sorted(
        (
            {
                "tecnico": _persona(fila),
                "dias_promedio": _dias(fila["promedio"]),
                "ordenes": fila["ordenes"],
            }
            for fila in consultas.tiempo_por_tecnico(consulta, rango)
        ),
        key=lambda fila: (fila["tecnico"]["nombre"].lower(), fila["tecnico"]["id"]),
    )
    return {
        "desde": rango.desde,
        "hasta": rango.hasta,
        "por_tipo_equipo": por_tipo,
        "por_tecnico": por_tecnico,
    }


def reporte_ingresos(consulta, rango):
    totales = consultas.totales_de_ingresos(consulta, rango)
    por_dia = consultas.cobrado_por_dia(consulta, rango)
    reparaciones = _pesos(totales["reparaciones"])
    diagnosticos = _pesos(totales["diagnosticos"])
    dias = []
    for dia in rango.fechas():
        cobrado = por_dia.get(dia, {})
        del_dia_reparaciones = _pesos(cobrado.get("reparaciones"))
        del_dia_diagnosticos = _pesos(cobrado.get("diagnosticos"))
        dias.append(
            {
                "fecha": dia,
                "reparaciones": del_dia_reparaciones,
                "diagnosticos": del_dia_diagnosticos,
                "total": del_dia_reparaciones + del_dia_diagnosticos,
            }
        )
    return {
        "desde": rango.desde,
        "hasta": rango.hasta,
        "total": reparaciones + diagnosticos,
        "reparaciones": reparaciones,
        "diagnosticos": diagnosticos,
        "por_dia": dias,
        "por_metodo_pago": [
            {
                "metodo_pago": metodo.value,
                "valor": _pesos(totales[f"metodo_{metodo.value}"]),
            }
            for metodo in MetodoPago
        ],
    }


def reporte_fallas_frecuentes(consulta, rango):
    return {
        "desde": rango.desde,
        "hasta": rango.hasta,
        "filas": [
            {
                "categoria_falla": fila["categoria_falla"],
                "tipo_equipo": fila["equipo__tipo"],
                "total": fila["total"],
            }
            for fila in consultas.fallas_frecuentes(consulta, rango)
        ],
    }


REPORTES = {
    "ordenes-por-tecnico": reporte_ordenes_por_tecnico,
    "tiempo-promedio": reporte_tiempo_promedio,
    "ingresos": reporte_ingresos,
    "fallas-frecuentes": reporte_fallas_frecuentes,
}


def generar_reporte(reporte, usuario, rango):
    """Datos del reporte ``reporte`` (una llave de ``REPORTES``) en el rango,
    sobre las órdenes que el usuario puede ver."""
    return REPORTES[reporte](ordenes_visibles(usuario), rango)


# ---------------------------------------------------------------------------
# Exportación (11.2)
# ---------------------------------------------------------------------------

TITULOS = {
    "ordenes-por-tecnico": "Órdenes por técnico",
    "tiempo-promedio": "Tiempo promedio de reparación",
    "ingresos": "Ingresos",
    "fallas-frecuentes": "Fallas frecuentes",
}


@dataclass(frozen=True)
class Archivo:
    nombre: str
    tipo: str
    contenido: bytes


def nombre_de_archivo(reporte, rango, formato):
    """``tecnofix-<reporte>-<periodo>.<formato>``.

    El periodo es ``AAAA-MM`` si el rango empieza el día 1 y termina dentro del
    mismo mes (el mes completo o lo que va del mes actual); si no,
    ``AAAA-MM-DD_AAAA-MM-DD``.
    """
    desde, hasta = rango.desde, rango.hasta
    ultimo_dia = calendar.monthrange(desde.year, desde.month)[1]
    mismo_mes = (desde.year, desde.month) == (hasta.year, hasta.month)
    if (
        desde.day == 1
        and mismo_mes
        and (hasta.day == ultimo_dia or hasta == timezone.localdate())
    ):
        periodo = f"{desde:%Y-%m}"
    else:
        periodo = f"{desde:%Y-%m-%d}_{hasta:%Y-%m-%d}"
    return f"tecnofix-{reporte}-{periodo}.{formato}"


def _etiqueta(opciones, valor):
    return opciones(valor).label if valor in opciones.values else str(valor)


def _tablas(reporte, datos):
    """Las tablas del archivo de cada reporte, iguales a las de la pantalla (8.2)."""
    if reporte == "ordenes-por-tecnico":
        return [
            exportar.Tabla(
                "Órdenes por técnico",
                ("Técnico", "Recibidas", "Terminadas", "Entregadas", "Abiertas"),
                ("texto", "entero", "entero", "entero", "entero"),
                [
                    (
                        fila["tecnico"]["nombre"],
                        fila["recibidas"],
                        fila["terminadas"],
                        fila["entregadas"],
                        fila["abiertas"],
                    )
                    for fila in datos["filas"]
                ],
            )
        ]
    if reporte == "tiempo-promedio":
        tipos = ("texto", "dias", "entero")
        return [
            exportar.Tabla(
                "Por tipo de equipo",
                ("Tipo de equipo", "Días promedio", "Órdenes entregadas"),
                tipos,
                [
                    (
                        _etiqueta(TipoEquipo, fila["tipo_equipo"]),
                        fila["dias_promedio"],
                        fila["ordenes"],
                    )
                    for fila in datos["por_tipo_equipo"]
                ],
            ),
            exportar.Tabla(
                "Por técnico",
                ("Técnico", "Días promedio", "Órdenes entregadas"),
                tipos,
                [
                    (fila["tecnico"]["nombre"], fila["dias_promedio"], fila["ordenes"])
                    for fila in datos["por_tecnico"]
                ],
            ),
        ]
    if reporte == "ingresos":
        return [
            exportar.Tabla(
                "Resumen",
                ("Concepto", "Monto"),
                ("texto", "dinero"),
                [
                    ("Reparaciones (órdenes entregadas)", datos["reparaciones"]),
                    ("Diagnósticos (órdenes devueltas)", datos["diagnosticos"]),
                    ("Total", datos["total"]),
                ],
            ),
            exportar.Tabla(
                "Por día",
                ("Día", "Reparaciones", "Diagnósticos", "Total"),
                ("fecha", "dinero", "dinero", "dinero"),
                [
                    (
                        dia["fecha"],
                        dia["reparaciones"],
                        dia["diagnosticos"],
                        dia["total"],
                    )
                    for dia in datos["por_dia"]
                ],
            ),
            exportar.Tabla(
                "Por método de pago",
                ("Método de pago", "Monto"),
                ("texto", "dinero"),
                [
                    (_etiqueta(MetodoPago, fila["metodo_pago"]), fila["valor"])
                    for fila in datos["por_metodo_pago"]
                ],
            ),
        ]
    return [
        exportar.Tabla(
            "Fallas frecuentes",
            ("Categoría de falla", "Tipo de equipo", "Órdenes"),
            ("texto", "texto", "entero"),
            [
                (
                    _etiqueta(CategoriaFalla, fila["categoria_falla"]),
                    _etiqueta(TipoEquipo, fila["tipo_equipo"]),
                    fila["total"],
                )
                for fila in datos["filas"]
            ],
        )
    ]


def exportar_reporte(reporte, datos, formato, usuario, rango, peticion=None):
    """Arma el archivo ``xlsx`` o ``pdf`` del reporte y deja ``reporte_exportado``
    en la bitácora de seguridad con el reporte, el formato y el rango.

    ``peticion`` solo se usa para tomar la IP del evento de auditoría.
    """
    documento = exportar.Documento(
        titulo=f"TecnoFix Dolores · {TITULOS[reporte]}",
        subtitulo=f"Del {rango.desde:%d/%m/%Y} al {rango.hasta:%d/%m/%Y}",
        tablas=_tablas(reporte, datos),
    )
    if formato == "xlsx":
        contenido, tipo = exportar.a_excel(documento), exportar.TIPO_EXCEL
    elif formato == "pdf":
        contenido, tipo = exportar.a_pdf(documento), exportar.TIPO_PDF
    else:
        raise ValueError(f"Formato de exportación desconocido: {formato}")
    registrar_auditoria(
        AccionAuditoria.REPORTE_EXPORTADO,
        usuario,
        detalle={
            "reporte": reporte,
            "formato": formato,
            "desde": rango.desde,
            "hasta": rango.hasta,
        },
        request=peticion,
    )
    return Archivo(nombre_de_archivo(reporte, rango, formato), tipo, contenido)
