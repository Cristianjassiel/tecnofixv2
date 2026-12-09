"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Fija la forma de las órdenes (secciones 9.3 y 9.4) en el contrato. Pasa al
agente de flujo de órdenes en la fase B3, que lo reemplaza sin cambiar el JSON.
"""

from rest_framework import serializers

from apps.catalogo.serializers import (
    AccesorioSerializer,
    ServicioResumenSerializer,
    campo_monto,
)
from apps.core.esquema import OPCIONES_ESTADO_ORDEN as OPCIONES_ESTADO
from apps.core.esquema import OPCIONES_TIPO_EQUIPO

OPCIONES_PRIORIDAD = [("normal", "Normal"), ("urgente", "Urgente")]
OPCIONES_CATEGORIA_FALLA = [
    ("pantalla", "Pantalla"),
    ("bateria", "Batería"),
    ("carga", "Carga"),
    ("software", "Software"),
    ("teclado", "Teclado"),
    ("humedad", "Humedad"),
    ("audio", "Audio"),
    ("camara", "Cámara"),
    ("otro", "Otro"),
]
OPCIONES_METODO_PAGO = [
    ("efectivo", "Efectivo"),
    ("tarjeta", "Tarjeta"),
    ("transferencia", "Transferencia"),
]
OPCIONES_MOMENTO_EVIDENCIA = [("recepcion", "Recepción"), ("entrega", "Entrega")]
ACCIONES_PERMITIDAS = [
    "editar",
    "iniciarDiagnostico",
    "cotizar",
    "aprobar",
    "rechazar",
    "terminar",
    "entregar",
    "marcarSinReparacion",
    "devolver",
    "calificar",
    "registrarGarantia",
    "subirEvidencia",
]


# ---------------------------------------------------------------------------
# Piezas anidadas
# ---------------------------------------------------------------------------


class PersonaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField(help_text="Nombre completo.")


class ClienteDeOrdenSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre_completo = serializers.CharField()


class ClienteDeOrdenDetalleSerializer(ClienteDeOrdenSerializer):
    telefono = serializers.CharField()


class EquipoDeOrdenSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    tipo = serializers.ChoiceField(choices=OPCIONES_TIPO_EQUIPO)
    marca = serializers.CharField()
    modelo = serializers.CharField()


class EquipoDeOrdenDetalleSerializer(EquipoDeOrdenSerializer):
    numero_serie = serializers.CharField()
    color = serializers.CharField(allow_blank=True)


class CotizacionSerializer(serializers.Serializer):
    servicio = ServicioResumenSerializer(allow_null=True)
    costo_refaccion = campo_monto()
    costo_mano_obra = campo_monto()
    cargo_diagnostico = campo_monto()
    total = campo_monto(help_text="Lo calcula el backend.")
    aprobada = serializers.BooleanField(
        allow_null=True, help_text="`null` = pendiente de respuesta del cliente."
    )
    fecha_creacion = serializers.DateTimeField()
    fecha_respuesta = serializers.DateTimeField(allow_null=True)


class CalificacionSerializer(serializers.Serializer):
    puntuacion = serializers.IntegerField(min_value=1, max_value=5)
    comentario = serializers.CharField(allow_blank=True, max_length=500)
    fecha = serializers.DateTimeField()


# ---------------------------------------------------------------------------
# Lectura de órdenes (9.4)
# ---------------------------------------------------------------------------


class OrdenCortaSerializer(serializers.Serializer):
    folio = serializers.IntegerField()
    estado = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    estado_etiqueta = serializers.CharField()
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD)
    cliente = ClienteDeOrdenSerializer()
    equipo = EquipoDeOrdenSerializer()
    tecnico = PersonaSerializer(allow_null=True)
    fecha_recepcion = serializers.DateTimeField()
    fecha_entrega_estimada = serializers.DateField()


class OrdenDetalleSerializer(serializers.Serializer):
    folio = serializers.IntegerField()
    estado = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    estado_etiqueta = serializers.CharField()
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD)
    categoria_falla = serializers.ChoiceField(choices=OPCIONES_CATEGORIA_FALLA)
    falla_reportada = serializers.CharField()
    diagnostico_tecnico = serializers.CharField(allow_blank=True)
    notas_reparacion = serializers.CharField(allow_blank=True)
    cliente = ClienteDeOrdenDetalleSerializer()
    equipo = EquipoDeOrdenDetalleSerializer()
    tecnico = PersonaSerializer(allow_null=True)
    recibida_por = PersonaSerializer()
    accesorios = AccesorioSerializer(many=True)
    otros_accesorios = serializers.CharField(allow_blank=True)
    fecha_recepcion = serializers.DateTimeField()
    fecha_entrega_estimada = serializers.DateField()
    fecha_entrega = serializers.DateTimeField(allow_null=True)
    cotizacion = CotizacionSerializer(allow_null=True)
    costo_final = campo_monto(allow_null=True)
    metodo_pago = serializers.ChoiceField(choices=OPCIONES_METODO_PAGO, allow_null=True)
    garantia_dias = serializers.IntegerField()
    en_garantia = serializers.BooleanField()
    es_de_garantia = serializers.BooleanField()
    orden_original = serializers.IntegerField(
        allow_null=True, help_text="Folio de la orden original (órdenes de garantía)."
    )
    calificacion = CalificacionSerializer(allow_null=True)
    acciones_permitidas = serializers.ListField(
        child=serializers.ChoiceField(choices=ACCIONES_PERMITIDAS),
        help_text="Acciones que el usuario actual puede hacer sobre la orden (5.5).",
    )


class EventoHistorialSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    estado_anterior = serializers.ChoiceField(choices=OPCIONES_ESTADO, allow_null=True)
    estado_nuevo = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    usuario = PersonaSerializer()
    fecha = serializers.DateTimeField()
    comentario = serializers.CharField(allow_blank=True)


class EventoBitacoraSerializer(EventoHistorialSerializer):
    folio = serializers.IntegerField()


class EvidenciaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    imagen = serializers.URLField(help_text="Dirección de la foto bajo /media/.")
    momento = serializers.ChoiceField(choices=OPCIONES_MOMENTO_EVIDENCIA)
    fecha = serializers.DateTimeField()


# ---------------------------------------------------------------------------
# Escritura (9.3, con los límites de la sección 6 del documento del frontend)
# ---------------------------------------------------------------------------


class OrdenCrearSerializer(serializers.Serializer):
    equipo = serializers.IntegerField(help_text="`id` del equipo.")
    tecnico = serializers.IntegerField(
        required=False, allow_null=True, help_text="`id` de `/api/tecnicos/`; opcional."
    )
    falla_reportada = serializers.CharField(min_length=10, max_length=500)
    categoria_falla = serializers.ChoiceField(choices=OPCIONES_CATEGORIA_FALLA)
    accesorios = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        help_text="`id` de los accesorios.",
    )
    otros_accesorios = serializers.CharField(
        required=False, allow_blank=True, max_length=200
    )
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD, default="normal")
    fecha_entrega_estimada = serializers.DateField(help_text="No anterior a hoy.")


class OrdenEditarSerializer(serializers.Serializer):
    tecnico = serializers.IntegerField(allow_null=True)
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD)
    fecha_entrega_estimada = serializers.DateField(help_text="No anterior a hoy.")


class ComentarioOpcionalSerializer(serializers.Serializer):
    comentario = serializers.CharField(required=False, allow_blank=True, max_length=500)


class CotizarSerializer(serializers.Serializer):
    diagnostico_tecnico = serializers.CharField(min_length=10, max_length=1000)
    servicio = serializers.IntegerField(
        required=False,
        allow_null=True,
        help_text="`id` de un servicio activo del tipo de equipo de la orden.",
    )
    costo_refaccion = campo_monto()
    costo_mano_obra = campo_monto()
    cargo_diagnostico = campo_monto(help_text="En una orden de garantía siempre es 0.")


class TerminarSerializer(serializers.Serializer):
    notas_reparacion = serializers.CharField(min_length=10, max_length=1000)
    costo_final = campo_monto()


class CobroSerializer(serializers.Serializer):
    metodo_pago = serializers.ChoiceField(choices=OPCIONES_METODO_PAGO)


class SinReparacionSerializer(serializers.Serializer):
    comentario = serializers.CharField(
        min_length=10, max_length=500, help_text="Por qué no tiene arreglo."
    )


class CalificarSerializer(serializers.Serializer):
    puntuacion = serializers.IntegerField(min_value=1, max_value=5)
    comentario = serializers.CharField(required=False, allow_blank=True, max_length=500)


class GarantiaSerializer(serializers.Serializer):
    falla_reportada = serializers.CharField(min_length=10, max_length=500)
    categoria_falla = serializers.ChoiceField(choices=OPCIONES_CATEGORIA_FALLA)


class EvidenciaSubirSerializer(serializers.Serializer):
    imagen = serializers.ImageField(help_text="JPG o PNG de máximo 5 MB.")
    momento = serializers.ChoiceField(choices=OPCIONES_MOMENTO_EVIDENCIA)
