"""Forma del JSON del resumen del dashboard (sección 11.1) y de los reportes
(sección 11.2, forma fijada en contratos.md 5.5), y validación de sus parámetros.

Solo forma y validación de campos: los cálculos viven en ``services`` y
``selectors``.
"""

from rest_framework import serializers

from apps.ordenes.serializers import (
    OPCIONES_CATEGORIA_FALLA,
    OPCIONES_ESTADO,
    OPCIONES_METODO_PAGO,
    OPCIONES_TIPO_EQUIPO,
    PersonaSerializer,
)

from . import services

OPCIONES_PERIODO = list(services.PERIODOS)
OPCIONES_FORMATO = list(services.FORMATOS)
OPCIONES_UNIDAD = [
    ("ordenes", "Órdenes"),
    ("mxn", "Pesos mexicanos"),
    ("dias", "Días"),
    ("estrellas", "Estrellas"),
]
INDICADORES = (
    "ordenesAbiertas, ingresos, tiempoPromedio, calificacionPromedio, cotizacionesPendientes "
    "(administrador); listasParaEntregar, cotizacionesPendientes, fechaVencida, recibidasHoy, "
    "cobradoHoy (recepcionista); misAbiertas, misUrgentes, porDiagnosticar, enReparacion, "
    "terminadasEnPeriodo (técnico)."
)


def campo_total(**opciones):
    """Suma de montos en pesos: número con 2 decimales, sin el tope de un solo monto."""
    return serializers.DecimalField(max_digits=14, decimal_places=2, **opciones)


# ---------------------------------------------------------------------------
# Resumen del dashboard (11.1)
# ---------------------------------------------------------------------------


class IndicadorSerializer(serializers.Serializer):
    id = serializers.CharField(help_text=f"Identificador del indicador: {INDICADORES}")
    etiqueta = serializers.CharField()
    valor = serializers.FloatField(
        allow_null=True,
        help_text=(
            "`null` si no se puede calcular (un promedio sin datos); un conteo o una "
            "suma sin datos es 0."
        ),
    )
    unidad = serializers.ChoiceField(choices=OPCIONES_UNIDAD)
    variacion = serializers.FloatField(
        allow_null=True,
        help_text=(
            "Contra el periodo anterior de la misma duración (0.12 = +12 %). Solo la "
            "llevan los indicadores que cuentan hechos de un periodo (ingresos, "
            "tiempoPromedio, calificacionPromedio, recibidasHoy, cobradoHoy, "
            "terminadasEnPeriodo); los que cuentan existencias del momento "
            "(ordenesAbiertas, cotizacionesPendientes, listasParaEntregar, "
            "fechaVencida, misAbiertas, misUrgentes, porDiagnosticar, enReparacion) "
            "la tienen siempre en `null`. También es `null` si no hay valor anterior "
            "o si el anterior es 0."
        ),
    )


class PuntoPorFechaSerializer(serializers.Serializer):
    fecha = serializers.DateField()
    valor = serializers.FloatField()


class PuntoPorEstadoSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    etiqueta = serializers.CharField()
    valor = serializers.IntegerField()


class SeriesSerializer(serializers.Serializer):
    ordenes_por_dia = PuntoPorFechaSerializer(
        many=True, required=False, help_text="Solo administrador."
    )
    ingresos_por_dia = PuntoPorFechaSerializer(
        many=True, required=False, help_text="Solo administrador."
    )
    ordenes_por_estado = PuntoPorEstadoSerializer(many=True)


class ActividadSerializer(serializers.Serializer):
    folio = serializers.IntegerField()
    estado_nuevo = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    usuario = serializers.CharField(
        help_text="Nombre completo de quien hizo el cambio."
    )
    fecha = serializers.DateTimeField()


class ResumenSerializer(serializers.Serializer):
    indicadores = IndicadorSerializer(many=True)
    series = SeriesSerializer()
    actividad_reciente = ActividadSerializer(many=True, help_text="Últimos 10 cambios.")
    actualizado_en = serializers.DateTimeField()


# ---------------------------------------------------------------------------
# Reportes (11.2)
# ---------------------------------------------------------------------------


class RangoSerializer(serializers.Serializer):
    desde = serializers.DateField()
    hasta = serializers.DateField()


class FilaOrdenesPorTecnicoSerializer(serializers.Serializer):
    tecnico = PersonaSerializer()
    recibidas = serializers.IntegerField()
    terminadas = serializers.IntegerField()
    entregadas = serializers.IntegerField()
    abiertas = serializers.IntegerField()


class ReporteOrdenesPorTecnicoSerializer(RangoSerializer):
    filas = FilaOrdenesPorTecnicoSerializer(many=True)


class TiempoPorTipoEquipoSerializer(serializers.Serializer):
    tipo_equipo = serializers.ChoiceField(choices=OPCIONES_TIPO_EQUIPO)
    dias_promedio = serializers.FloatField()
    ordenes = serializers.IntegerField(help_text="Órdenes entregadas consideradas.")


class TiempoPorTecnicoSerializer(serializers.Serializer):
    tecnico = PersonaSerializer()
    dias_promedio = serializers.FloatField()
    ordenes = serializers.IntegerField(help_text="Órdenes entregadas consideradas.")


class ReporteTiempoPromedioSerializer(RangoSerializer):
    por_tipo_equipo = TiempoPorTipoEquipoSerializer(many=True)
    por_tecnico = TiempoPorTecnicoSerializer(many=True)


class IngresoPorDiaSerializer(serializers.Serializer):
    fecha = serializers.DateField()
    reparaciones = campo_total(help_text="Órdenes entregadas ese día.")
    diagnosticos = campo_total(help_text="Órdenes devueltas ese día.")
    total = campo_total()


class IngresoPorMetodoPagoSerializer(serializers.Serializer):
    metodo_pago = serializers.ChoiceField(choices=OPCIONES_METODO_PAGO)
    valor = campo_total()


class ReporteIngresosSerializer(RangoSerializer):
    total = campo_total()
    reparaciones = campo_total(help_text="Órdenes entregadas.")
    diagnosticos = campo_total(help_text="Órdenes devueltas.")
    por_dia = IngresoPorDiaSerializer(many=True)
    por_metodo_pago = IngresoPorMetodoPagoSerializer(many=True)


class FilaFallaFrecuenteSerializer(serializers.Serializer):
    categoria_falla = serializers.ChoiceField(choices=OPCIONES_CATEGORIA_FALLA)
    tipo_equipo = serializers.ChoiceField(choices=OPCIONES_TIPO_EQUIPO)
    total = serializers.IntegerField()


class ReporteFallasFrecuentesSerializer(RangoSerializer):
    filas = FilaFallaFrecuenteSerializer(many=True)


# ---------------------------------------------------------------------------
# Parámetros de entrada
# ---------------------------------------------------------------------------


class ParametrosResumenSerializer(serializers.Serializer):
    periodo = serializers.ChoiceField(
        choices=OPCIONES_PERIODO,
        default=services.PERIODO_POR_DEFECTO,
        error_messages={"invalid_choice": "Elige 7d, 30d, mes o anio."},
    )


class ParametrosReporteSerializer(serializers.Serializer):
    desde = serializers.DateField(required=False)
    hasta = serializers.DateField(required=False)
    formato = serializers.ChoiceField(
        choices=OPCIONES_FORMATO,
        default="json",
        error_messages={"invalid_choice": "Elige json, xlsx o pdf."},
    )

    def _validar_fecha(self, fecha):
        error = services.error_de_fecha(fecha)
        if error:
            raise serializers.ValidationError(error)
        return fecha

    def validate_desde(self, fecha):
        return self._validar_fecha(fecha)

    def validate_hasta(self, fecha):
        return self._validar_fecha(fecha)

    def validate(self, datos):
        rango = services.rango_de_reporte(datos.get("desde"), datos.get("hasta"))
        error = services.error_del_rango(rango)
        if error:
            raise serializers.ValidationError({"hasta": error})
        datos["rango"] = rango
        return datos
