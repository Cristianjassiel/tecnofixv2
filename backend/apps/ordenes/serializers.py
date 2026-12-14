"""Forma del JSON de las órdenes (documento técnico, secciones 9.3 y 9.4).

Los serializers de lectura son de solo salida: el estado, el folio y los
montos calculados nunca se escriben desde aquí. Los de escritura validan los
campos con los límites de la sección 6 del documento del frontend; las reglas
de negocio viven en ``services.py`` y ``flujo.py``.
"""

from django.utils import timezone
from PIL import Image, UnidentifiedImageError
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


def nombre_de_usuario(usuario):
    """Nombre completo del usuario; si no tiene, su nombre de usuario."""
    return usuario.get_full_name() or usuario.username


# ``{ id, nombre }``. Acepta un usuario o un diccionario con esas claves.
class PersonaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField(help_text="Nombre completo.")

    def to_representation(self, instance):
        if hasattr(instance, "get_full_name"):
            return {"id": instance.pk, "nombre": nombre_de_usuario(instance)}
        return super().to_representation(instance)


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


class AccionesPermitidasField(serializers.ListField):
    """``accionesPermitidas`` del usuario de la petición (5.5), calculadas por
    ``flujo.acciones_permitidas``."""

    def get_attribute(self, instance):
        from .flujo import acciones_permitidas

        solicitud = self.context.get("request")
        usuario = getattr(solicitud, "user", None)
        return acciones_permitidas(instance, usuario)


# Forma corta de 9.4. Espera órdenes de ``ordenes_visibles`` (con
# ``equipo__cliente`` y ``tecnico`` ya cargados).
class OrdenCortaSerializer(serializers.Serializer):
    folio = serializers.IntegerField()
    estado = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    estado_etiqueta = serializers.CharField(source="get_estado_display")
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD)
    cliente = ClienteDeOrdenSerializer(source="equipo.cliente")
    equipo = EquipoDeOrdenSerializer()
    tecnico = PersonaSerializer(allow_null=True)
    fecha_recepcion = serializers.DateTimeField()
    fecha_entrega_estimada = serializers.DateField()


# Forma completa de 9.4. Necesita ``request`` en el contexto para
# ``accionesPermitidas``.
class OrdenDetalleSerializer(serializers.Serializer):
    folio = serializers.IntegerField()
    estado = serializers.ChoiceField(choices=OPCIONES_ESTADO)
    estado_etiqueta = serializers.CharField(source="get_estado_display")
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD)
    categoria_falla = serializers.ChoiceField(choices=OPCIONES_CATEGORIA_FALLA)
    falla_reportada = serializers.CharField()
    diagnostico_tecnico = serializers.CharField(allow_blank=True)
    notas_reparacion = serializers.CharField(allow_blank=True)
    cliente = ClienteDeOrdenDetalleSerializer(source="equipo.cliente")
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
        source="orden_original.folio",
        allow_null=True,
        help_text="Folio de la orden original (órdenes de garantía).",
    )
    calificacion = CalificacionSerializer(allow_null=True)
    acciones_permitidas = AccionesPermitidasField(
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
    folio = serializers.IntegerField(source="orden.folio")


class UrlDeArchivoField(serializers.URLField):
    """Dirección del archivo guardado (``/media/...``), en el mismo origen que la API."""

    def to_representation(self, value):
        return value.url if value else None


class EvidenciaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    imagen = UrlDeArchivoField(help_text="Dirección de la foto bajo /media/.")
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

    def validate_fecha_entrega_estimada(self, valor):
        return validar_no_anterior_a_hoy(valor)


class OrdenEditarSerializer(serializers.Serializer):
    tecnico = serializers.IntegerField(allow_null=True)
    prioridad = serializers.ChoiceField(choices=OPCIONES_PRIORIDAD)
    fecha_entrega_estimada = serializers.DateField(help_text="No anterior a hoy.")

    def validate_fecha_entrega_estimada(self, valor):
        return validar_no_anterior_a_hoy(valor)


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


TAMANO_MAXIMO_DE_IMAGEN = 5 * 1024 * 1024
EXTENSION_POR_FORMATO = {"JPEG": "jpg", "PNG": "png"}
MENSAJE_IMAGEN_INVALIDA = "Sube una foto JPG o PNG."


class EvidenciaSubirSerializer(serializers.Serializer):
    # ``FileField`` y no ``ImageField``: así el tamaño se revisa antes de que
    # Pillow abra el archivo, y Pillow revisa el formato en ``validate_imagen``.
    imagen = serializers.FileField(
        help_text="JPG o PNG de máximo 5 MB.",
        # La traducción de DRF dice «vació».
        error_messages={"empty": "El archivo enviado está vacío."},
    )
    momento = serializers.ChoiceField(choices=OPCIONES_MOMENTO_EVIDENCIA)

    def validate_imagen(self, archivo):
        """Solo JPG o PNG de máximo 5 MB, revisados con Pillow por su contenido
        (no por su nombre). El nombre que mandó el usuario se descarta."""
        if archivo.size > TAMANO_MAXIMO_DE_IMAGEN:
            raise serializers.ValidationError("La foto no puede pesar más de 5 MB.")
        try:
            archivo.seek(0)
            with Image.open(archivo) as imagen:
                formato = imagen.format
                imagen.verify()
        except (
            UnidentifiedImageError,
            Image.DecompressionBombError,
            OSError,
            SyntaxError,
            ValueError,
        ):
            raise serializers.ValidationError(MENSAJE_IMAGEN_INVALIDA) from None
        if formato not in EXTENSION_POR_FORMATO:
            raise serializers.ValidationError(MENSAJE_IMAGEN_INVALIDA)
        archivo.seek(0)
        archivo.name = f"foto.{EXTENSION_POR_FORMATO[formato]}"
        return archivo


def validar_no_anterior_a_hoy(fecha):
    """La fecha estimada no puede ser anterior a hoy en hora de México."""
    if fecha < timezone.localdate():
        raise serializers.ValidationError(
            "La fecha estimada no puede ser anterior a hoy."
        )
    return fecha
