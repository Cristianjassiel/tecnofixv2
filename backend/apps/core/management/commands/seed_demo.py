"""Datos de demostración de TecnoFix Dolores (documento técnico, sección 14.1).

``python manage.py seed_demo`` reinicia y carga:

- Las cuentas de demostración (contraseña ``demo1234``), ninguna con acceso al
  panel de administración. Además de las siete de siempre, tienen cuenta de
  portal todos los clientes cuyas órdenes pasaron por una aprobación: solo el
  cliente dueño aprueba o rechaza (tabla 9.1).
- 26 clientes, 36 equipos y 44 órdenes en todos los estados, en los últimos
  90 días, con historial coherente con la tabla 9.1.
- 17 servicios en el catálogo y los 5 accesorios base.
- Los casos del guion (folios 1001 a 1006) y eventos de ejemplo de la
  bitácora de seguridad.

Al reiniciar borra los datos del negocio, toda la bitácora de seguridad y sus
propias cuentas; conserva los demás usuarios (por ejemplo, un superusuario).
Se puede correr dos veces seguidas: los datos salen iguales cada vez (no usa
números al azar). Las órdenes se crean con las fábricas de datos de prueba,
que las dejan ya en su estado (excepción de la sección 9.2).
"""

from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace

from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.catalogo.models import Accesorio, Servicio, TipoEquipo
from apps.catalogo.tests.fabricas import crear_accesorio, crear_servicio
from apps.clientes.models import Cliente, Equipo
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.core.auditoria import registrar_auditoria
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import GRUPO_POR_ROL, Especialidad, Rol, Usuario
from apps.cuentas.tests.fabricas import crear_usuario
from apps.ordenes.models import (
    FOLIO_INICIAL,
    AccesorioDeOrden,
    Calificacion,
    CategoriaFalla,
    ContadorFolio,
    Cotizacion,
    Estado,
    EvidenciaFoto,
    HistorialEstado,
    MetodoPago,
    OrdenServicio,
    Prioridad,
)
from apps.ordenes.tests.fabricas import (
    camino_hasta,
    crear_calificacion,
    crear_orden,
    crear_orden_de_garantia,
)

CONTRASENA_DEMO = "demo1234"

# ---------------------------------------------------------------------------
# Cuentas
# ---------------------------------------------------------------------------

PERSONAL = (
    # usuario, nombre, apellidos, rol, especialidad, teléfono
    ("roberto", "Roberto", "Hernández Ruiz", Rol.ADMINISTRADOR, None, "4185550101"),
    ("ana", "Ana", "Ramírez Soto", Rol.RECEPCIONISTA, None, "4185550102"),
    ("luis", "Luis", "Pérez Gómez", Rol.TECNICO, Especialidad.CELULARES, "4185550103"),
    (
        "jorge",
        "Jorge",
        "Martínez Ortiz",
        Rol.TECNICO,
        Especialidad.LAPTOPS_TABLETS,
        "4185550104",
    ),
)

# Clientes: (usuario del portal o None, nombre, apellidos, ¿con correo?).
# Los tres primeros son las cuentas del guion; los seis siguientes, las cuentas
# extra de los clientes cuyas órdenes pasaron por una aprobación.
CLIENTES = (
    ("maria", "María", "López Hernández", True),
    ("joseluis", "José Luis", "García Torres", True),
    ("anakaren", "Ana Karen", "Sánchez Morales", True),
    ("carlos.mendoza", "Carlos", "Mendoza Ríos", True),
    ("fernanda.ruiz", "Fernanda", "Ruiz Delgado", True),
    ("miguel.ortega", "Miguel Ángel", "Ortega Luna", True),
    ("guadalupe.vega", "Guadalupe", "Vega Navarro", True),
    ("ricardo.campos", "Ricardo", "Campos Aguilar", True),
    ("veronica.salas", "Verónica", "Salas Rangel", True),
    (None, "Juan Carlos", "Ibarra Mora", True),
    (None, "Laura Patricia", "Guerrero Solís", False),
    (None, "Francisco Javier", "Medina Cruz", True),
    (None, "Sofía Alejandra", "Cervantes Ríos", False),
    (None, "Alejandro", "Moreno Paredes", False),
    (None, "Diana", "Estrada Villalobos", True),
    (None, "Raúl", "Jiménez Lara", False),
    (None, "Patricia", "Domínguez Rocha", True),
    (None, "Eduardo", "Herrera Castillo", False),
    (None, "Mónica", "Velázquez Ponce", True),
    (None, "Arturo", "Navarro Fuentes", False),
    (None, "Claudia", "Ramos Ávila", True),
    (None, "Héctor", "Luna Barrera", False),
    (None, "Gabriela", "Cortés Zamora", True),
    (None, "Jesús", "Rangel Becerra", False),
    (None, "Leticia", "Mejía Robles", False),
    (None, "Óscar", "Pineda Salazar", True),
)

USUARIOS_DEMO = tuple(fila[0] for fila in PERSONAL) + tuple(
    fila[0] for fila in CLIENTES if fila[0]
)

CALLES = (
    "Calle Hidalgo",
    "Calle Puebla",
    "Calle Guanajuato",
    "Calle Jalisco",
    "Calle Zacatecas",
    "Calle Michoacán",
    "Calle Chihuahua",
    "Calle Tabasco",
)
COLONIAS = ("Centro", "San Cristóbal", "Los Reyes", "Infonavit", "El Llanito")

# ---------------------------------------------------------------------------
# Catálogo
# ---------------------------------------------------------------------------

ACCESORIOS_BASE = ("Cargador", "Funda", "Memoria SD", "Chip SIM", "Lápiz óptico")

# nombre, tipo de equipo, refacción, mano de obra, categoría que atiende, activo
SERVICIOS = (
    ("Cambio de pantalla", TipoEquipo.CELULAR, 850, 400, CategoriaFalla.PANTALLA, True),
    ("Cambio de batería", TipoEquipo.CELULAR, 450, 250, CategoriaFalla.BATERIA, True),
    (
        "Reparación de puerto de carga",
        TipoEquipo.CELULAR,
        300,
        350,
        CategoriaFalla.CARGA,
        True,
    ),
    (
        "Reinstalación de software",
        TipoEquipo.CELULAR,
        0,
        350,
        CategoriaFalla.SOFTWARE,
        True,
    ),
    (
        "Cambio de cámara trasera",
        TipoEquipo.CELULAR,
        700,
        300,
        CategoriaFalla.CAMARA,
        True,
    ),
    ("Cambio de bocina", TipoEquipo.CELULAR, 250, 300, CategoriaFalla.AUDIO, True),
    ("Limpieza por humedad", TipoEquipo.CELULAR, 0, 500, CategoriaFalla.HUMEDAD, True),
    ("Cambio de teclado", TipoEquipo.LAPTOP, 900, 400, CategoriaFalla.TECLADO, True),
    (
        "Cambio de pantalla de laptop",
        TipoEquipo.LAPTOP,
        2200,
        600,
        CategoriaFalla.PANTALLA,
        True,
    ),
    (
        "Formateo e instalación de sistema",
        TipoEquipo.LAPTOP,
        0,
        450,
        CategoriaFalla.SOFTWARE,
        True,
    ),
    (
        "Cambio de batería de laptop",
        TipoEquipo.LAPTOP,
        1300,
        350,
        CategoriaFalla.BATERIA,
        True,
    ),
    (
        "Reparación de centro de carga",
        TipoEquipo.LAPTOP,
        400,
        500,
        CategoriaFalla.CARGA,
        True,
    ),
    (
        "Limpieza de ventilador y pasta térmica",
        TipoEquipo.LAPTOP,
        150,
        350,
        CategoriaFalla.OTRO,
        True,
    ),
    (
        "Cambio de pantalla de tablet",
        TipoEquipo.TABLET,
        1600,
        500,
        CategoriaFalla.PANTALLA,
        True,
    ),
    (
        "Cambio de batería de tablet",
        TipoEquipo.TABLET,
        800,
        350,
        CategoriaFalla.BATERIA,
        True,
    ),
    (
        "Reparación de puerto de carga de tablet",
        TipoEquipo.TABLET,
        350,
        350,
        CategoriaFalla.CARGA,
        True,
    ),
    (
        "Actualización de software de tablet",
        TipoEquipo.TABLET,
        0,
        300,
        CategoriaFalla.SOFTWARE,
        False,
    ),
)

# ---------------------------------------------------------------------------
# Equipos: tipo, marca, modelo, color, prefijo de serie
# ---------------------------------------------------------------------------

EQUIPOS = (
    # 0 a 15: celulares
    (TipoEquipo.CELULAR, "Samsung", "Galaxy A54", "Negro", "R58T"),
    (TipoEquipo.CELULAR, "Samsung", "Galaxy A14", "Azul", "R58N"),
    (TipoEquipo.CELULAR, "Apple", "iPhone 12", "Blanco", "F2LX"),
    (TipoEquipo.CELULAR, "Apple", "iPhone 13", "Medianoche", "F4KQ"),
    (TipoEquipo.CELULAR, "Motorola", "Moto G84", "Grafito", "ZY22"),
    (TipoEquipo.CELULAR, "Motorola", "Moto E13", "Verde", "ZY32"),
    (TipoEquipo.CELULAR, "Xiaomi", "Redmi Note 12", "Gris", "XMRN"),
    (TipoEquipo.CELULAR, "Xiaomi", "Redmi 12C", "Azul", "XMRC"),
    (TipoEquipo.CELULAR, "Huawei", "P30 Lite", "Negro", "HWPL"),
    (TipoEquipo.CELULAR, "OPPO", "A78", "Negro", "OPA7"),
    (TipoEquipo.CELULAR, "Samsung", "Galaxy S21 FE", "Lavanda", "R5CR"),
    (TipoEquipo.CELULAR, "Apple", "iPhone 11", "Rojo", "DX3M"),
    (TipoEquipo.CELULAR, "Motorola", "Edge 40", "Negro", "ZY40"),
    (TipoEquipo.CELULAR, "Xiaomi", "Poco X5 Pro", "Amarillo", "XMPX"),
    (TipoEquipo.CELULAR, "Samsung", "Galaxy A34", "Plata", "R58M"),
    (TipoEquipo.CELULAR, "Honor", "X8", "Azul", "HNX8"),
    # 16 a 25: laptops
    (TipoEquipo.LAPTOP, "HP", "Pavilion 15", "Plata", "5CD1"),
    (TipoEquipo.LAPTOP, "Lenovo", "IdeaPad 3", "Gris", "PF3A"),
    (TipoEquipo.LAPTOP, "Dell", "Inspiron 15 3520", "Negro", "DL35"),
    (TipoEquipo.LAPTOP, "Acer", "Aspire 5", "Plata", "NXA5"),
    (TipoEquipo.LAPTOP, "ASUS", "VivoBook 15", "Azul", "ASVB"),
    (TipoEquipo.LAPTOP, "HP", "240 G9", "Gris", "5CG9"),
    (TipoEquipo.LAPTOP, "Lenovo", "ThinkPad E14", "Negro", "PF4E"),
    (TipoEquipo.LAPTOP, "Apple", "MacBook Air M1", "Gris espacial", "C02M"),
    (TipoEquipo.LAPTOP, "Huawei", "MateBook D15", "Plata", "HWMD"),
    (TipoEquipo.LAPTOP, "Acer", "Nitro 5", "Negro", "NXN5"),
    # 26 a 35: tablets
    (TipoEquipo.TABLET, "Apple", "iPad 9a generación", "Gris", "DMPA"),
    (TipoEquipo.TABLET, "Samsung", "Galaxy Tab A8", "Gris", "R9TA"),
    (TipoEquipo.TABLET, "Lenovo", "Tab M10", "Azul", "HA1M"),
    (TipoEquipo.TABLET, "Huawei", "MatePad 11", "Gris", "HWMP"),
    (TipoEquipo.TABLET, "Xiaomi", "Pad 6", "Azul", "XMP6"),
    (TipoEquipo.TABLET, "Samsung", "Galaxy Tab S6 Lite", "Rosa", "R9TS"),
    (TipoEquipo.TABLET, "Apple", "iPad Air 4", "Azul", "DMPR"),
    (TipoEquipo.TABLET, "Amazon", "Fire HD 10", "Negro", "G0AF"),
    (TipoEquipo.TABLET, "Lenovo", "Tab P11", "Gris", "HA1P"),
    (TipoEquipo.TABLET, "Alcatel", "Tab 1T", "Blanco", "ALT1"),
)


def duenio_del_equipo(indice):
    """Índice del cliente dueño de cada equipo. Los equipos 0 a 25 son del
    cliente con el mismo número; las tablets 26 a 35, de los clientes con cuenta."""
    if indice < len(CLIENTES):
        return indice
    return (0, 1, 2, 3, 4, 5, 6, 7, 8, 0)[indice - len(CLIENTES)]


# ---------------------------------------------------------------------------
# Textos de las órdenes por categoría: falla, diagnóstico y notas
# ---------------------------------------------------------------------------

TEXTOS = {
    CategoriaFalla.PANTALLA: (
        "La pantalla tiene líneas de colores y no responde bien al tacto.",
        "La pantalla está dañada por un golpe y hay que cambiarla completa.",
        "Se cambió la pantalla y se probó el táctil en toda la superficie.",
    ),
    CategoriaFalla.BATERIA: (
        "La batería se descarga muy rápido y el equipo se apaga solo.",
        "La batería está desgastada y ya no guarda la carga. Hay que cambiarla.",
        "Se cambió la batería y se hizo una prueba de carga completa.",
    ),
    CategoriaFalla.CARGA: (
        "No carga, aunque se conecte con otro cargador.",
        "El puerto de carga está flojo y sucio. Hay que cambiarlo.",
        "Se cambió el puerto de carga y se probó con dos cargadores.",
    ),
    CategoriaFalla.SOFTWARE: (
        "Se queda trabado en el logo al encender.",
        "El sistema está dañado. Hay que reinstalarlo; antes se respalda la información.",
        "Se reinstaló el sistema, se restauró el respaldo y se actualizaron las apps.",
    ),
    CategoriaFalla.TECLADO: (
        "Varias teclas no funcionan y otras escriben doble.",
        "El teclado se dañó por un líquido derramado. Hay que cambiarlo.",
        "Se cambió el teclado y se probaron todas las teclas.",
    ),
    CategoriaFalla.HUMEDAD: (
        "Se mojó con lluvia y desde entonces no enciende.",
        "Hay corrosión en la placa por humedad. Se limpia y se revisan los componentes.",
        "Se limpió la placa con ultrasonido y el equipo volvió a encender.",
    ),
    CategoriaFalla.AUDIO: (
        "No se escucha nada en las llamadas ni con música.",
        "La bocina está dañada. Hay que cambiarla.",
        "Se cambió la bocina y se probó en llamada y con música.",
    ),
    CategoriaFalla.CAMARA: (
        "La cámara trasera sale borrosa y no enfoca.",
        "El módulo de la cámara trasera está dañado. Hay que cambiarlo.",
        "Se cambió la cámara trasera y se probó el enfoque.",
    ),
    CategoriaFalla.OTRO: (
        "Hace un ruido raro y se calienta mucho.",
        "El ventilador está sucio y la pasta térmica seca. Se limpia y se cambia.",
        "Se limpió el ventilador y se cambió la pasta térmica; ya no se calienta.",
    ),
}

MOTIVOS_SIN_REPARACION = (
    "La placa está dañada y no hay refacción disponible para este modelo.",
    "La humedad dañó el procesador; la reparación no es posible.",
)
COMENTARIOS_DE_RECHAZO = (
    "Me parece caro, prefiero comprar otro.",
    "Por ahora no lo voy a reparar, gracias.",
)
COMENTARIOS_DE_CALIFICACION = {
    5: "Muy rápidos y amables. Quedó como nuevo.",
    4: "Buen servicio, aunque tardó un día más de lo dicho.",
    3: "Lo repararon, pero me avisaron tarde.",
    2: "El diagnóstico fue claro, pero la atención fue lenta.",
}


@dataclass(frozen=True)
class OrdenDemo:
    """Una orden de la demostración.

    ``dias``: hace cuántos días se recibió. ``categoria``: categoría de la falla.
    """

    equipo: int
    estado: str
    dias: float
    categoria: str
    sin_reparacion: bool = False
    prioridad: str = Prioridad.NORMAL
    tecnico_asignado: bool = True
    calificacion: int | None = None
    ajuste: bool = False
    garantia_de: int | None = None
    accesorios: tuple = ()


E = Estado
C = CategoriaFalla

# Los seis primeros son los casos del guion: folios 1001 a 1006.
ORDENES = (
    OrdenDemo(0, E.REVISION, 3, C.PANTALLA, accesorios=("Funda",)),  # 1001 maria
    OrdenDemo(1, E.RECIBIDO, 0.15, C.CARGA, accesorios=("Cargador",)),  # 1002 luis
    OrdenDemo(2, E.TERMINADO, 6, C.BATERIA),  # 1003 anakaren
    OrdenDemo(27, E.RECHAZADO, 6, C.PANTALLA),  # 1004 joseluis
    OrdenDemo(26, E.ENTREGADO, 10, C.BATERIA, accesorios=("Cargador",)),  # 1005 maria
    OrdenDemo(28, E.ENTREGADO, 50, C.CARGA, calificacion=4),  # 1006 anakaren
    # Abiertas y recientes
    OrdenDemo(9, E.RECIBIDO, 1, C.HUMEDAD, tecnico_asignado=False),
    OrdenDemo(16, E.RECIBIDO, 2, C.TECLADO, accesorios=("Cargador",)),
    OrdenDemo(
        10,
        E.RECIBIDO,
        0.5,
        C.PANTALLA,
        prioridad=Prioridad.URGENTE,
        tecnico_asignado=False,
    ),
    OrdenDemo(17, E.DIAGNOSTICO, 3, C.SOFTWARE),
    OrdenDemo(11, E.DIAGNOSTICO, 4, C.CAMARA, prioridad=Prioridad.URGENTE),
    OrdenDemo(18, E.DIAGNOSTICO, 9, C.OTRO),
    OrdenDemo(3, E.REVISION, 4, C.AUDIO),
    OrdenDemo(29, E.REVISION, 8, C.PANTALLA, accesorios=("Funda", "Lápiz óptico")),
    OrdenDemo(4, E.ARREGLANDO, 5, C.CARGA),
    OrdenDemo(30, E.ARREGLANDO, 9, C.BATERIA, prioridad=Prioridad.URGENTE),
    OrdenDemo(5, E.TERMINADO, 7, C.SOFTWARE),
    OrdenDemo(31, E.TERMINADO, 12, C.CARGA, accesorios=("Cargador",)),
    OrdenDemo(19, E.RECHAZADO, 5, C.HUMEDAD, sin_reparacion=True),
    OrdenDemo(33, E.RECHAZADO, 10, C.PANTALLA),
    # Cerradas, repartidas en los últimos 90 días
    OrdenDemo(7, E.ENTREGADO, 15, C.PANTALLA, calificacion=5),
    OrdenDemo(32, E.ENTREGADO, 20, C.BATERIA, calificacion=4),
    OrdenDemo(8, E.ENTREGADO, 25, C.CARGA, calificacion=5, ajuste=True),
    OrdenDemo(33, E.ENTREGADO, 30, C.SOFTWARE),
    OrdenDemo(3, E.ENTREGADO, 38, C.CAMARA, calificacion=3, accesorios=("Chip SIM",)),
    OrdenDemo(34, E.ENTREGADO, 50, C.PANTALLA, calificacion=5),
    OrdenDemo(35, E.ENTREGADO, 60, C.CARGA, calificacion=4),
    OrdenDemo(4, E.ENTREGADO, 70, C.BATERIA, calificacion=5),
    OrdenDemo(5, E.ENTREGADO, 85, C.AUDIO, ajuste=True),
    OrdenDemo(6, E.ENTREGADO, 12, C.PANTALLA, accesorios=("Funda",)),
    OrdenDemo(6, E.RECIBIDO, 2, C.PANTALLA, garantia_de=29),
    OrdenDemo(20, E.DEVUELTO, 18, C.HUMEDAD, sin_reparacion=True),
    OrdenDemo(21, E.DEVUELTO, 40, C.TECLADO, sin_reparacion=True),
    OrdenDemo(7, E.DEVUELTO, 33, C.HUMEDAD, calificacion=3),
    OrdenDemo(22, E.DEVUELTO, 65, C.OTRO, sin_reparacion=True),
    OrdenDemo(8, E.DEVUELTO, 80, C.PANTALLA),
    OrdenDemo(23, E.DIAGNOSTICO, 2, C.CARGA),
    OrdenDemo(13, E.RECIBIDO, 1, C.BATERIA, accesorios=("Memoria SD",)),
    OrdenDemo(24, E.RECHAZADO, 3, C.OTRO, sin_reparacion=True),
    OrdenDemo(26, E.ENTREGADO, 55, C.SOFTWARE, calificacion=5),
    OrdenDemo(14, E.DEVUELTO, 28, C.CAMARA, sin_reparacion=True),
    OrdenDemo(25, E.DIAGNOSTICO, 5, C.PANTALLA, prioridad=Prioridad.URGENTE),
    OrdenDemo(15, E.RECIBIDO, 0.3, C.AUDIO),
    OrdenDemo(2, E.ENTREGADO, 75, C.PANTALLA, calificacion=4),
)

# Casos del guion (14.1): folio de cada uno.
FOLIO_COTIZACION_PENDIENTE_DE_MARIA = 1001
FOLIO_RECIBIDA_ASIGNADA_A_LUIS = 1002
FOLIO_TERMINADA = 1003
FOLIO_RECHAZADA = 1004
FOLIO_ENTREGADA_HACE_5_DIAS = 1005
FOLIO_ENTREGADA_HACE_45_DIAS = 1006

# Días exactos desde la entrega de los dos casos de garantía del guion.
DIAS_DESDE_LA_ENTREGA = {
    FOLIO_ENTREGADA_HACE_5_DIAS: 5,
    FOLIO_ENTREGADA_HACE_45_DIAS: 45,
}


def comprobar_casos_del_guion():
    """Revisa que existan los casos del guion de la tabla 14.1.

    Devuelve la lista de lo que falta (vacía si todo está).
    """
    hoy = timezone.localdate()
    faltantes = []

    def orden(folio):
        return (
            OrdenServicio.objects.select_related("equipo__cliente__usuario", "tecnico")
            .filter(folio=folio)
            .first()
        )

    caso = orden(FOLIO_COTIZACION_PENDIENTE_DE_MARIA)
    if not (
        caso
        and caso.estado == Estado.REVISION
        and caso.equipo.cliente.usuario
        and caso.equipo.cliente.usuario.username == "maria"
        and Cotizacion.objects.filter(orden=caso, aprobada__isnull=True).exists()
    ):
        faltantes.append("Orden de maria en revisión con cotización pendiente")

    caso = orden(FOLIO_RECIBIDA_ASIGNADA_A_LUIS)
    if not (
        caso
        and caso.estado == Estado.RECIBIDO
        and caso.tecnico
        and caso.tecnico.username == "luis"
    ):
        faltantes.append("Orden recibida asignada a luis")

    caso = orden(FOLIO_TERMINADA)
    if not (caso and caso.estado == Estado.TERMINADO):
        faltantes.append("Orden terminada")

    caso = orden(FOLIO_RECHAZADA)
    if not (caso and caso.estado == Estado.RECHAZADO):
        faltantes.append("Orden rechazada")

    caso = orden(FOLIO_ENTREGADA_HACE_5_DIAS)
    if not (
        caso
        and caso.estado == Estado.ENTREGADO
        and caso.fecha_entrega
        and (hoy - timezone.localdate(caso.fecha_entrega)).days == 5
        and not Calificacion.objects.filter(orden=caso).exists()
        and caso.en_garantia
    ):
        faltantes.append("Orden entregada hace 5 días sin calificar")

    caso = orden(FOLIO_ENTREGADA_HACE_45_DIAS)
    if not (
        caso
        and caso.estado == Estado.ENTREGADO
        and caso.fecha_entrega
        and (hoy - timezone.localdate(caso.fecha_entrega)).days == 45
        and not caso.en_garantia
    ):
        faltantes.append("Orden entregada hace 45 días (garantía vencida)")

    if not RegistroAuditoria.objects.exists():
        faltantes.append("Eventos de auditoría de ejemplo")
    return faltantes


class Command(BaseCommand):
    help = (
        "Reinicia y carga los datos de demostración (sección 14.1): cuentas con "
        "contraseña demo1234, clientes, equipos, catálogo, órdenes en todos los "
        "estados de los últimos 90 días, los casos del guion (folios 1001 a 1006) "
        "y eventos de ejemplo de la bitácora de seguridad. Borra los datos del "
        "negocio, toda la bitácora de seguridad y las cuentas de demostración; "
        "conserva los demás usuarios. Se puede correr varias veces."
    )

    def handle(self, *args, **opciones):
        self.ahora = timezone.now()
        with transaction.atomic():
            self.reiniciar()
            self.asegurar_grupos()
            self.crear_personal()
            self.crear_catalogo()
            self.crear_clientes_y_equipos()
            self.crear_ordenes()
            self.crear_eventos_de_auditoria()
        faltantes = comprobar_casos_del_guion()
        if faltantes:
            raise CommandError("Faltan casos del guion: " + "; ".join(faltantes))
        self.stdout.write(
            self.style.SUCCESS(
                f"Datos de demostración cargados: {Usuario.objects.filter(username__in=USUARIOS_DEMO).count()} "
                f"cuentas, {Cliente.objects.count()} clientes, {Equipo.objects.count()} "
                f"equipos, {OrdenServicio.objects.count()} órdenes, "
                f"{Servicio.objects.count()} servicios y "
                f"{RegistroAuditoria.objects.count()} eventos de auditoría."
            )
        )

    # -- Reinicio ----------------------------------------------------------

    def reiniciar(self):
        """Borra en orden lo que la base protege con PROTECT."""
        Calificacion.objects.all().delete()
        for evidencia in EvidenciaFoto.objects.all():
            evidencia.imagen.delete(save=False)
        EvidenciaFoto.objects.all().delete()
        HistorialEstado.objects.all().delete()
        Cotizacion.objects.all().delete()
        AccesorioDeOrden.objects.all().delete()
        # Primero las órdenes de las que no cuelga ninguna orden de garantía.
        while OrdenServicio.objects.exists():
            OrdenServicio.objects.filter(ordenes_de_garantia__isnull=True).delete()
        ContadorFolio.objects.update_or_create(
            pk=1, defaults={"valor": FOLIO_INICIAL - 1}
        )
        Equipo.objects.all().delete()
        Cliente.objects.all().delete()
        Servicio.objects.all().delete()
        Accesorio.objects.all().delete()
        RegistroAuditoria.objects.all().delete()
        Usuario.objects.filter(username__in=USUARIOS_DEMO).delete()

    def asegurar_grupos(self):
        # Mismos nombres que la migración 0003 de cuentas (por si alguien vació la base).
        for nombre in GRUPO_POR_ROL.values():
            Group.objects.get_or_create(name=nombre)

    # -- Cuentas y catálogo ------------------------------------------------

    def crear_personal(self):
        self.personal = {}
        for usuario, nombre, apellidos, rol, especialidad, telefono in PERSONAL:
            self.personal[usuario] = crear_usuario(
                rol,
                usuario=usuario,
                contrasena=CONTRASENA_DEMO,
                especialidad=especialidad,
                first_name=nombre,
                last_name=apellidos,
                email=f"{usuario}@tecnofix.mx",
                telefono=telefono,
                date_joined=self.ahora - timedelta(days=180),
            )

    def crear_catalogo(self):
        self.accesorios = {
            nombre: crear_accesorio(nombre) for nombre in ACCESORIOS_BASE
        }
        self.servicios = {}
        for nombre, tipo, refaccion, mano_de_obra, categoria, activo in SERVICIOS:
            servicio = crear_servicio(
                nombre,
                tipo_equipo=tipo,
                precio_refaccion=Decimal(refaccion),
                precio_mano_obra=Decimal(mano_de_obra),
                activo=activo,
            )
            if activo:
                self.servicios[(tipo, categoria)] = servicio
        self.servicio_inactivo = Servicio.objects.get(activo=False)

    def crear_clientes_y_equipos(self):
        self.clientes = []
        for indice, (usuario, nombre, apellidos, con_correo) in enumerate(CLIENTES):
            nombre_completo = f"{nombre} {apellidos}"
            telefono = f"418555{2000 + indice:04d}"
            cuenta = None
            correo = None
            if usuario:
                correo = f"{usuario}@example.com"
                cuenta = crear_usuario(
                    Rol.CLIENTE,
                    usuario=usuario,
                    contrasena=CONTRASENA_DEMO,
                    first_name=nombre,
                    last_name=apellidos,
                    email=correo,
                    telefono=telefono,
                    date_joined=self.ahora - timedelta(days=100 - indice),
                )
            elif con_correo:
                primer_nombre = nombre.split()[0].lower()
                primer_apellido = apellidos.split()[0].lower()
                correo = _sin_acentos(f"{primer_nombre}.{primer_apellido}@example.com")
            self.clientes.append(
                crear_cliente(
                    usuario=cuenta,
                    nombre_completo=nombre_completo,
                    telefono=telefono,
                    correo=correo,
                    direccion=(
                        f"{CALLES[indice % len(CALLES)]} {12 + indice * 7}, "
                        f"{COLONIAS[indice % len(COLONIAS)]}"
                    ),
                    fecha_registro=self.ahora - timedelta(days=100 - indice),
                )
            )
        self.equipos = []
        for indice, (tipo, marca, modelo, color, prefijo) in enumerate(EQUIPOS):
            self.equipos.append(
                crear_equipo(
                    self.clientes[duenio_del_equipo(indice)],
                    tipo=tipo,
                    marca=marca,
                    modelo=modelo,
                    color=color,
                    numero_serie=f"{prefijo}{40213 + indice * 7919:07d}",
                )
            )

    # -- Órdenes -----------------------------------------------------------

    def crear_ordenes(self):
        self.ordenes = []
        for numero, demo in enumerate(ORDENES):
            self.ordenes.append(self.crear_orden(numero, demo))

    def crear_orden(self, numero, demo):
        equipo = self.equipos[demo.equipo]
        falla, diagnostico, notas = TEXTOS[demo.categoria]
        camino = camino_hasta(demo.estado, sin_reparacion=demo.sin_reparacion)
        fecha_recepcion, intervalo = self.fechas_de(numero, demo, len(camino))
        servicio = self.servicios.get((equipo.tipo, demo.categoria))
        tecnico = None
        if demo.tecnico_asignado:
            tecnico = self.personal[
                "luis" if equipo.tipo == TipoEquipo.CELULAR else "jorge"
            ]
        recibida_por = self.personal["roberto" if numero % 7 == 3 else "ana"]
        comentarios = {}
        if E.RECHAZADO in camino and not demo.sin_reparacion:
            comentarios[E.RECHAZADO] = COMENTARIOS_DE_RECHAZO[numero % 2]
        if len(camino) > 1:
            comentarios[E.DIAGNOSTICO] = "Empiezo la revisión del equipo."
        costo_final = None
        if demo.ajuste:
            total = (
                servicio.precio_refaccion
                + servicio.precio_mano_obra
                + Decimal("150.00")
            )
            costo_final = total - Decimal("100.00")
            notas = (
                f"{notas} Se descontaron $100 de la mano de obra porque la "
                "refacción costó menos de lo cotizado."
            )
        opciones = {
            "sin_reparacion": demo.sin_reparacion,
            "equipo": equipo,
            "tecnico": tecnico,
            "recibida_por": recibida_por,
            "entregada_por": self.personal["ana"],
            "fecha_recepcion": fecha_recepcion,
            "intervalo": intervalo,
            "fecha_entrega_estimada": timezone.localdate(fecha_recepcion)
            + timedelta(days=3 + numero % 4),
            "prioridad": demo.prioridad,
            "categoria_falla": demo.categoria,
            "falla_reportada": falla,
            "accesorios": [self.accesorios[nombre] for nombre in demo.accesorios],
            "servicio": servicio,
            "diagnostico_tecnico": diagnostico,
            "notas_reparacion": notas,
            "motivo_sin_reparacion": MOTIVOS_SIN_REPARACION[numero % 2],
            "costo_final": costo_final,
            "metodo_pago": tuple(MetodoPago)[numero % 3],
            "comentarios": comentarios,
        }
        if demo.garantia_de is not None:
            opciones["falla_reportada"] = (
                "La pantalla volvió a parpadear después de la reparación."
            )
            orden = crear_orden_de_garantia(
                self.ordenes[demo.garantia_de], demo.estado, **opciones
            )
        else:
            orden = crear_orden(demo.estado, **opciones)
        if demo.calificacion:
            crear_calificacion(
                orden,
                puntuacion=demo.calificacion,
                comentario=COMENTARIOS_DE_CALIFICACION[demo.calificacion],
            )
        return orden

    def fechas_de(self, numero, demo, pasos):
        """Fecha de recepción y separación entre pasos de una orden.

        Los dos casos de garantía del guion se entregan exactamente hace 5 y
        45 días. En las demás, el último paso ocurre como máximo un día
        después de la recepción por paso, y siempre antes de ahora.
        """
        folio = FOLIO_INICIAL + numero
        if folio in DIAS_DESDE_LA_ENTREGA:
            intervalo = timedelta(days=1)
            fecha_entrega = self.ahora - timedelta(days=DIAS_DESDE_LA_ENTREGA[folio])
            return fecha_entrega - intervalo * (pasos - 1), intervalo
        # Hora de llegada entre las 10:00 y las 17:00 para que se vea natural.
        fecha_recepcion = self.ahora - timedelta(days=demo.dias)
        disponible = self.ahora - fecha_recepcion - timedelta(hours=1)
        intervalo = timedelta(days=1)
        if pasos > 1:
            intervalo = min(intervalo, disponible / (pasos - 1))
        return fecha_recepcion, intervalo

    # -- Bitácora de seguridad --------------------------------------------

    def crear_eventos_de_auditoria(self):
        """Eventos de ejemplo de cada tipo de la tabla 8.6, con la fecha de la carga."""
        peticion = SimpleNamespace(META={"REMOTE_ADDR": "192.168.1.20"})
        roberto = self.personal["roberto"]
        ana = self.personal["ana"]
        maria = self.clientes[0].usuario
        carlos = self.clientes[3].usuario
        pantalla = Servicio.objects.get(nombre="Cambio de pantalla")
        hoy = timezone.localdate(self.ahora)
        eventos = (
            (AccionAuditoria.LOGIN_FALLIDO, "robrto", None, None),
            (AccionAuditoria.LOGIN_CORRECTO, roberto, None, None),
            (
                AccionAuditoria.USUARIO_CREADO,
                roberto,
                carlos,
                {"despues": {"usuario": "carlos.mendoza", "rol": Rol.CLIENTE}},
            ),
            (
                AccionAuditoria.USUARIO_EDITADO,
                roberto,
                self.personal["jorge"],
                {
                    "antes": {"telefono": "4185550199"},
                    "despues": {"telefono": "4185550104"},
                },
            ),
            (
                AccionAuditoria.USUARIO_DESACTIVADO,
                roberto,
                self.clientes[8].usuario,
                None,
            ),
            (AccionAuditoria.USUARIO_ACTIVADO, roberto, self.clientes[8].usuario, None),
            (
                AccionAuditoria.PRECIO_CAMBIADO,
                roberto,
                pantalla,
                {
                    "antes": {
                        "precio_refaccion": "800.00",
                        "precio_mano_obra": "400.00",
                    },
                    "despues": {
                        "precio_refaccion": "850.00",
                        "precio_mano_obra": "400.00",
                    },
                },
            ),
            (
                AccionAuditoria.SERVICIO_DESACTIVADO,
                roberto,
                self.servicio_inactivo,
                None,
            ),
            (
                AccionAuditoria.REPORTE_EXPORTADO,
                roberto,
                None,
                {
                    "reporte": "ingresos",
                    "formato": "xlsx",
                    "desde": hoy.replace(day=1),
                    "hasta": hoy,
                },
            ),
            (AccionAuditoria.LOGIN_CORRECTO, ana, None, None),
            (AccionAuditoria.LOGOUT, ana, None, None),
            (AccionAuditoria.LOGIN_FALLIDO, "ana.ramirez", None, None),
            (AccionAuditoria.LOGIN_FALLIDO, "ana.ramirez", None, None),
            (
                AccionAuditoria.CUENTA_BLOQUEADA,
                "ana.ramirez",
                None,
                {"hasta": self.ahora + timedelta(minutes=15)},
            ),
            (
                AccionAuditoria.RECUPERACION_SOLICITADA,
                None,
                None,
                {"correo": "maria@example.com"},
            ),
            (AccionAuditoria.CONTRASENA_CAMBIADA, maria, None, None),
            (AccionAuditoria.LOGIN_CORRECTO, maria, None, None),
        )
        for accion, usuario, objeto, detalle in eventos:
            registrar_auditoria(
                accion, usuario, objeto=objeto, detalle=detalle, request=peticion
            )


def _sin_acentos(texto):
    return texto.translate(str.maketrans("áéíóúüñ", "aeiouun"))
