"""Lógica de autenticación y de usuarios (documento técnico, sección 8).

Las vistas reciben la petición, llaman a estas funciones y responden. Aquí se
cuentan los intentos fallidos, se bloquea, se envía el enlace de recuperación,
se aplican las reglas de los usuarios y se escribe la bitácora de seguridad.

Ningún registro, mensaje ni respuesta lleva contraseñas ni tokens.
"""

import hashlib
import logging
import math
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.exceptions import ObjectDoesNotExist
from django.core.exceptions import ValidationError as ErrorDeValidacionDeDjango
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.exceptions import AuthenticationFailed, Throttled, ValidationError

from apps.clientes.models import Cliente
from apps.core.auditoria import obtener_ip, registrar_auditoria
from apps.core.errores import Conflicto
from apps.core.models import AccionAuditoria
from apps.cuentas.models import GRUPO_POR_ROL, Rol, Usuario, rol_de
from apps.cuentas.permisos import permisos_de
from apps.cuentas.serializers import id_de_cliente_ligado, nombre_completo

registro = logging.getLogger("apps.cuentas")

# ---------------------------------------------------------------------------
# Bloqueo tras intentos fallidos (8.3)
# ---------------------------------------------------------------------------

FALLOS_PARA_BLOQUEAR_USUARIO = 5
FALLOS_PARA_BLOQUEAR_IP = 20
DURACION_DEL_BLOQUEO = timedelta(minutes=15)

MENSAJE_TOKEN_INVALIDO = (
    "El enlace para recuperar la contraseña no es válido o ya se usó. Pide uno nuevo."
)
MENSAJE_CONTRASENAS_DISTINTAS = "Las contraseñas no coinciden."


def normalizar_usuario(texto):
    """Nombre de usuario normalizado (8.3): minúsculas y sin espacios."""
    return "".join((texto or "").split()).lower()


def _clave(tipo, valor):
    # La caché recibe un resumen: el texto tecleado nunca es parte de la llave.
    resumen = hashlib.sha256(str(valor).encode("utf-8")).hexdigest()
    return f"cuentas:login:{tipo}:{resumen}"


def _sujetos_del_bloqueo(usuario_normalizado, ip):
    """Pares (tipo, valor, límite) que se cuentan en cada intento."""
    sujetos = [("usuario", usuario_normalizado, FALLOS_PARA_BLOQUEAR_USUARIO)]
    if ip:
        sujetos.append(("ip", ip, FALLOS_PARA_BLOQUEAR_IP))
    return sujetos


def segundos_de_bloqueo(usuario_normalizado, ip):
    """Segundos que faltan del bloqueo más largo vigente; 0 si no hay bloqueo."""
    ahora = timezone.now()
    restantes = 0
    for tipo, valor, _limite in _sujetos_del_bloqueo(usuario_normalizado, ip):
        hasta = cache.get(_clave(f"bloqueo:{tipo}", valor))
        if hasta is not None and hasta > ahora:
            restantes = max(restantes, math.ceil((hasta - ahora).total_seconds()))
    return restantes


# El contador no es un número que se lee y se vuelve a escribir: con la caché
# de base de datos, ``cache.incr`` también lee y escribe en dos pasos, y los
# intentos simultáneos se pisaban (QA-02). Cada intento aparta un lugar propio
# (``intento:<tipo>:<n>``) con ``cache.add``, que inserta la llave en la tabla
# de la caché: su llave primaria impide que dos peticiones aparten el mismo
# lugar. El intento se aparta ANTES de revisar la contraseña, así que con 5
# lugares nunca se revisan más de 5 contraseñas seguidas, lleguen como lleguen.
#
# Un acceso correcto no es un fallo (8.3, QA-20): libera su propio lugar en el
# contador de la IP sin tocar los de los demás, y el siguiente intento ocupa el
# hueco. Tampoco alarga la vida de los fallos anteriores: eso solo lo hace un
# fallo, cuando ya se sabe que lo es.


def _claves_de_intentos(tipo, valor, limite):
    return [
        _clave(f"intento:{tipo}:{numero}", valor) for numero in range(1, limite + 1)
    ]


def _apartar_intento(tipo, valor, limite):
    """Aparta el siguiente intento del contador y devuelve su número (1 a
    ``limite``), o ``None`` si ya están todos apartados."""
    duracion = int(DURACION_DEL_BLOQUEO.total_seconds())
    claves = _claves_de_intentos(tipo, valor, limite)
    # Leerlas borra las vencidas: así ``cache.add`` las vuelve a insertar (y la
    # llave primaria decide) en vez de actualizar una fila vencida.
    ocupadas = cache.get_many(claves)
    for numero, clave in enumerate(claves, start=1):
        if clave in ocupadas or not cache.add(clave, True, duracion):
            continue
        return numero
    return None


def _apartar_intentos(usuario_normalizado, ip):
    """Aparta un intento en cada contador. Devuelve ``{tipo: número}``, o ``None``
    si algún contador ya no tiene lugar (otros intentos simultáneos lo llenaron)."""
    apartados = {}
    for tipo, valor, limite in _sujetos_del_bloqueo(usuario_normalizado, ip):
        numero = _apartar_intento(tipo, valor, limite)
        if numero is None:
            return None
        apartados[tipo] = numero
    return apartados


def _alargar_fallos_anteriores(tipo, valor, limite, propio):
    """Como un contador: tras un fallo, los fallos anteriores duran 15 minutos
    desde el último. Solo se alargan los que siguen vigentes."""
    duracion = int(DURACION_DEL_BLOQUEO.total_seconds())
    claves = _claves_de_intentos(tipo, valor, limite)
    # Leerlas borra las vencidas, para que ``touch`` no reviva ninguna.
    for clave in cache.get_many(claves):
        if clave != claves[propio - 1]:
            cache.touch(clave, duracion)


def _bloquear_si_llego_al_limite(usuario_normalizado, ip, apartados):
    """Tras un fallo, bloquea cada contador cuyo intento fue el último permitido.
    Devuelve el motivo del primer bloqueo y su fin, o ``(None, None)``."""
    duracion = int(DURACION_DEL_BLOQUEO.total_seconds())
    motivo = hasta = None
    for tipo, valor, limite in _sujetos_del_bloqueo(usuario_normalizado, ip):
        if apartados.get(tipo, 0) < limite:
            _alargar_fallos_anteriores(tipo, valor, limite, apartados[tipo])
            continue
        fin = timezone.now() + DURACION_DEL_BLOQUEO
        # Primero el bloqueo y luego vaciar el contador: un intento simultáneo
        # que aparte un lugar recién liberado ya encuentra el bloqueo.
        cache.set(_clave(f"bloqueo:{tipo}", valor), fin, duracion)
        cache.delete_many(_claves_de_intentos(tipo, valor, limite))
        if motivo is None:
            motivo, hasta = tipo, fin
    return motivo, hasta


def reiniciar_bloqueo(usuario_normalizado):
    """Reinicia el contador y el bloqueo del usuario. El de la IP nunca se
    reinicia: un acceso correcto solo libera su propio lugar (8.3, QA-20)."""
    cache.delete_many(
        [
            *_claves_de_intentos(
                "usuario", usuario_normalizado, FALLOS_PARA_BLOQUEAR_USUARIO
            ),
            _clave("bloqueo:usuario", usuario_normalizado),
        ]
    )


def _liberar_intento_de_la_ip(ip, apartados):
    """Un acceso correcto no ocupa lugar en el contador de la IP: devuelve el
    suyo y deja intactos los de los fallos (8.3, QA-20)."""
    if ip and "ip" in apartados:
        cache.delete(_clave(f"intento:ip:{apartados['ip']}", ip))


# ---------------------------------------------------------------------------
# Sesión (8.1 y 8.2)
# ---------------------------------------------------------------------------


def sesion_de(request):
    """Datos de la sesión con la forma de 8.2."""
    usuario = request.user
    return {
        "usuario": {
            "id": usuario.pk,
            "nombre": nombre_completo(usuario),
            "correo": usuario.email,
            "rol": rol_de(usuario),
        },
        "permisos": permisos_de(usuario),
        "expira_en": request.session.get_expiry_date(),
    }


def _nombre_de_usuario_de(usuario_normalizado):
    """Nombre de usuario real a partir de lo tecleado (usuario o correo).

    Si es un correo de una cuenta, devuelve su nombre de usuario; si no,
    devuelve lo tecleado tal cual, para que el contador sea el mismo.
    """
    if "@" in usuario_normalizado:
        encontrado = (
            Usuario.objects.filter(email__iexact=usuario_normalizado)
            .values_list("username", flat=True)
            .first()
        )
        if encontrado:
            return encontrado
    return usuario_normalizado


def _segundos_de_espera(usuario_normalizado, ip):
    # Sin bloqueo vigente (otro intento simultáneo todavía no lo fija): se pide
    # esperar el bloqueo completo.
    return segundos_de_bloqueo(usuario_normalizado, ip) or int(
        DURACION_DEL_BLOQUEO.total_seconds()
    )


def autenticar(
    request, texto_usuario, contrasena, detalle_extra=None, *, cuenta_admitida=None
):
    """Revisa las credenciales con el bloqueo de 8.3 y devuelve el usuario.

    Lanza ``Throttled`` (429) o ``AuthenticationFailed`` (401). La usan el
    inicio de sesión de la API y el del panel de administración, así que los
    fallos de los dos cuentan para el mismo bloqueo. ``detalle_extra`` se agrega
    al detalle de los registros de la bitácora (por ejemplo, el origen).

    ``cuenta_admitida`` es una regla opcional de quien llama: si devuelve
    ``False`` para el usuario de unas credenciales correctas, el intento se trata
    exactamente como una contraseña incorrecta (``login_fallido``, cuenta para el
    bloqueo y la misma respuesta), para no revelar que la contraseña era buena.
    El panel no la pasa: sus superusuarios no tienen rol.

    Los fallos y los bloqueos se registran antes de lanzar el error, fuera de
    cualquier transacción, para que la respuesta de error no los deshaga.
    """
    detalle_extra = detalle_extra or {}
    usuario_normalizado = _nombre_de_usuario_de(normalizar_usuario(texto_usuario))
    ip = obtener_ip(request)

    restantes = segundos_de_bloqueo(usuario_normalizado, ip)
    if restantes:
        raise Throttled(wait=restantes)
    apartados = _apartar_intentos(usuario_normalizado, ip)
    if apartados is None or segundos_de_bloqueo(usuario_normalizado, ip):
        # Otros intentos simultáneos ya usaron los lugares o acaban de bloquear:
        # la contraseña ni siquiera se revisa.
        raise Throttled(wait=_segundos_de_espera(usuario_normalizado, ip))

    usuario = authenticate(request, username=usuario_normalizado, password=contrasena)
    if (
        usuario is not None
        and cuenta_admitida is not None
        and not cuenta_admitida(usuario)
    ):
        usuario = None
    if usuario is None:
        registrar_auditoria(
            AccionAuditoria.LOGIN_FALLIDO,
            texto_usuario,
            detalle={"usuario_tecleado": texto_usuario, **detalle_extra},
            request=request,
        )
        motivo, hasta = _bloquear_si_llego_al_limite(usuario_normalizado, ip, apartados)
        if motivo is not None:
            registrar_auditoria(
                AccionAuditoria.CUENTA_BLOQUEADA,
                texto_usuario,
                detalle={
                    "usuario_tecleado": texto_usuario,
                    "motivo": motivo,
                    "hasta": timezone.localtime(hasta),
                    **detalle_extra,
                },
                request=request,
            )
            raise Throttled(wait=_segundos_de_espera(usuario_normalizado, ip))
        raise AuthenticationFailed()

    _liberar_intento_de_la_ip(ip, apartados)
    reiniciar_bloqueo(usuario_normalizado)
    return usuario


def tiene_un_solo_rol(usuario):
    """``True`` si la cuenta tiene exactamente un rol (6.1)."""
    return rol_de(usuario) is not None


def iniciar_sesion(request, texto_usuario, contrasena):
    """Inicia la sesión de la API o lanza ``Throttled`` (429) o
    ``AuthenticationFailed`` (401).

    Solo entra una cuenta con exactamente un rol: sin rol (por ejemplo, un
    superusuario de ``createsuperuser``) o con varios, el intento es un fallo
    más, igual que una contraseña incorrecta. El panel no aplica esta regla.
    """
    usuario = autenticar(
        request, texto_usuario, contrasena, cuenta_admitida=tiene_un_solo_rol
    )
    login(request, usuario)
    registrar_auditoria(AccionAuditoria.LOGIN_CORRECTO, usuario, request=request)
    return sesion_de(request)


def cerrar_sesion(request):
    registrar_auditoria(AccionAuditoria.LOGOUT, request.user, request=request)
    logout(request)


# ---------------------------------------------------------------------------
# Recuperar contraseña (8.4)
# ---------------------------------------------------------------------------


def _enlace_de_recuperacion(usuario):
    uid = urlsafe_base64_encode(force_bytes(usuario.pk))
    token = default_token_generator.make_token(usuario)
    return f"{settings.FRONTEND_URL.rstrip('/')}/recuperar/{uid}/{token}"


def solicitar_recuperacion(request, correo):
    """Envía el enlace si el correo es de una cuenta activa. Nunca dice si existe."""
    correo = correo.strip().lower()
    usuario = Usuario.objects.filter(email__iexact=correo, is_active=True).first()
    registrar_auditoria(
        AccionAuditoria.RECUPERACION_SOLICITADA,
        None,
        objeto=usuario,
        detalle={"correo": correo},
        request=request,
    )
    if usuario is None:
        return
    mensaje = (
        f"Hola, {nombre_completo(usuario)}:\n\n"
        "Recibimos una solicitud para cambiar la contraseña de tu cuenta de "
        "TecnoFix Dolores. Para crear una nueva, abre este enlace:\n\n"
        f"{_enlace_de_recuperacion(usuario)}\n\n"
        "El enlace sirve una sola vez. Si tú no lo pediste, ignora este correo: "
        "tu contraseña no cambia.\n"
    )
    try:
        send_mail(
            "Recupera tu contraseña de TecnoFix Dolores",
            mensaje,
            settings.DEFAULT_FROM_EMAIL,
            [usuario.email],
        )
    except OSError:
        # SMTPException y los errores de conexión son OSError. La respuesta sigue siendo 204: un error aquí no debe revelar que el
        # correo existe. El registro no lleva el enlace ni el token.
        registro.exception("No se pudo enviar el correo de recuperación.")


def _usuario_del_uid(uid):
    try:
        pk = force_str(urlsafe_base64_decode(uid))
        return Usuario.objects.get(pk=pk, is_active=True)
    except (ValueError, TypeError, OverflowError, ObjectDoesNotExist):
        return None


def confirmar_recuperacion(request, uid, token, contrasena, confirmar_contrasena):
    """Fija la nueva contraseña. ``ValidationError`` (400) si algo no cuadra."""
    if contrasena != confirmar_contrasena:
        raise ValidationError({"confirmar_contrasena": MENSAJE_CONTRASENAS_DISTINTAS})
    usuario = _usuario_del_uid(uid)
    if usuario is None or not default_token_generator.check_token(usuario, token):
        raise ValidationError({"token": MENSAJE_TOKEN_INVALIDO})
    _validar_contrasena(contrasena, usuario)
    with transaction.atomic():
        usuario.set_password(contrasena)
        usuario.save(update_fields=["password"])
        registrar_auditoria(
            AccionAuditoria.CONTRASENA_CAMBIADA,
            usuario,
            objeto=usuario,
            request=request,
        )
    reiniciar_bloqueo(usuario.username)


def _validar_contrasena(contrasena, usuario):
    try:
        validate_password(contrasena, usuario)
    except ErrorDeValidacionDeDjango as error:
        raise ValidationError({"contrasena": error.messages[0]}) from error


# ---------------------------------------------------------------------------
# Gestión de usuarios (8.5)
# ---------------------------------------------------------------------------

MENSAJE_USUARIO_REPETIDO = "Ya existe un usuario con ese nombre."
MENSAJE_CORREO_REPETIDO = "Ya existe un usuario con ese correo."
MENSAJE_ESPECIALIDAD_OBLIGATORIA = "Elige la especialidad del técnico."
MENSAJE_ESPECIALIDAD_SOLO_TECNICO = "Solo los técnicos tienen especialidad."
MENSAJE_CLIENTE_SOLO_ROL_CLIENTE = (
    "Solo una cuenta con rol cliente se liga a un cliente."
)
MENSAJE_CLIENTE_NO_DISPONIBLE = "Elige un cliente que exista y no tenga cuenta."
MENSAJE_NO_DESACTIVARSE = "No puedes desactivar tu propia cuenta."
MENSAJE_NO_CAMBIAR_PROPIO_ROL = (
    "No puedes cambiar tu propio rol. Pide a otro administrador que lo haga."
)


def _foto(usuario):
    """Datos del usuario para el antes y el después de la bitácora."""
    return {
        "nombre": usuario.first_name,
        "apellidos": usuario.last_name,
        "usuario": usuario.username,
        "correo": usuario.email,
        "telefono": usuario.telefono,
        "rol": rol_de(usuario),
        "especialidad": usuario.especialidad,
        "cliente": id_de_cliente_ligado(usuario),
        "activo": usuario.is_active,
    }


def _validar_correo_unico(correo, excepto=None):
    repetidos = Usuario.objects.filter(email__iexact=correo)
    if excepto is not None:
        repetidos = repetidos.exclude(pk=excepto.pk)
    if repetidos.exists():
        raise ValidationError({"correo": MENSAJE_CORREO_REPETIDO})


def _validar_rol_y_extras(rol, especialidad, cliente_id, usuario=None):
    """Reglas cruzadas de 6.1 y 6.7. Devuelve el cliente que se ligará (o ``None``)."""
    if rol == Rol.TECNICO and not especialidad:
        raise ValidationError({"especialidad": MENSAJE_ESPECIALIDAD_OBLIGATORIA})
    if rol != Rol.TECNICO and especialidad:
        raise ValidationError({"especialidad": MENSAJE_ESPECIALIDAD_SOLO_TECNICO})
    if cliente_id is None:
        return None
    if rol != Rol.CLIENTE:
        raise ValidationError({"cliente": MENSAJE_CLIENTE_SOLO_ROL_CLIENTE})
    cliente = Cliente.objects.select_for_update().filter(pk=cliente_id).first()
    disponible = cliente is not None and (
        cliente.usuario_id is None
        or (usuario is not None and cliente.usuario_id == usuario.pk)
    )
    if not disponible:
        raise ValidationError({"cliente": MENSAJE_CLIENTE_NO_DISPONIBLE})
    return cliente


def _fijar_rol(usuario, rol):
    usuario.groups.set([Group.objects.get(name=GRUPO_POR_ROL[Rol(rol)])])


def _ligar_cliente(usuario, cliente):
    """Deja ligado exactamente ``cliente`` (o ninguno) a la cuenta."""
    actual = Cliente.objects.filter(usuario=usuario).first()
    if actual is not None and (cliente is None or actual.pk != cliente.pk):
        actual.usuario = None
        actual.save(update_fields=["usuario"])
    if cliente is not None and cliente.usuario_id != usuario.pk:
        cliente.usuario = usuario
        cliente.save(update_fields=["usuario"])
    # La relación inversa se cachea en la instancia: se refresca para la respuesta.
    usuario._state.fields_cache.pop("cliente", None)


def _guardar(usuario):
    try:
        with transaction.atomic():
            usuario.save()
    except IntegrityError as error:
        # Carrera con otra alta: el índice único de la base es la última palabra.
        if (
            Usuario.objects.filter(username=usuario.username)
            .exclude(pk=usuario.pk)
            .exists()
        ):
            raise ValidationError({"usuario": MENSAJE_USUARIO_REPETIDO}) from error
        raise ValidationError({"correo": MENSAJE_CORREO_REPETIDO}) from error


@transaction.atomic
def crear_usuario(datos, autor, request=None):
    """Crea un usuario con su único rol. ``datos`` viene de ``UsuarioCrearSerializer``."""
    rol = datos["rol"]
    correo = datos["correo"].lower()
    especialidad = datos.get("especialidad") or None
    if Usuario.objects.filter(username=datos["usuario"]).exists():
        raise ValidationError({"usuario": MENSAJE_USUARIO_REPETIDO})
    _validar_correo_unico(correo)
    cliente = _validar_rol_y_extras(rol, especialidad, datos.get("cliente"))

    usuario = Usuario(
        username=datos["usuario"],
        first_name=datos["nombre"],
        last_name=datos["apellidos"],
        email=correo,
        telefono=datos.get("telefono") or "",
        especialidad=especialidad,
        is_active=True,
    )
    _validar_contrasena(datos["contrasena"], usuario)
    usuario.set_password(datos["contrasena"])
    _guardar(usuario)
    _fijar_rol(usuario, rol)
    _ligar_cliente(usuario, cliente)

    registrar_auditoria(
        AccionAuditoria.USUARIO_CREADO,
        autor,
        objeto=usuario,
        detalle={"despues": _foto(usuario)},
        request=request,
    )
    return usuario


@transaction.atomic
def editar_usuario(usuario, datos, autor, request=None):
    """Edición parcial (PATCH). Nunca cambia ``usuario`` ni ``contrasena``.

    409 si el usuario intenta cambiarse su propio rol; mandar el mismo rol no
    es un cambio.
    """
    usuario = Usuario.objects.select_for_update().get(pk=usuario.pk)
    antes = _foto(usuario)

    rol = datos.get("rol", antes["rol"])
    cambia_rol = "rol" in datos and rol != antes["rol"]
    if cambia_rol and usuario.pk == autor.pk:
        # Igual que desactivarse: nadie se quita a sí mismo el acceso de administrador.
        raise Conflicto(MENSAJE_NO_CAMBIAR_PROPIO_ROL)
    if "especialidad" in datos:
        especialidad = datos["especialidad"] or None
    elif cambia_rol and rol != Rol.TECNICO:
        especialidad = None  # Deja de ser técnico: su especialidad se vacía.
    else:
        especialidad = usuario.especialidad
    if "cliente" in datos:
        cliente_id = datos["cliente"]
    elif rol == Rol.CLIENTE:
        cliente_id = antes["cliente"]
    else:
        cliente_id = None  # Deja de ser cliente: se desliga de su cliente.

    if "correo" in datos:
        datos = {**datos, "correo": datos["correo"].lower()}
        _validar_correo_unico(datos["correo"], excepto=usuario)
    cliente = _validar_rol_y_extras(rol, especialidad, cliente_id, usuario)

    for campo_api, campo_modelo in (
        ("nombre", "first_name"),
        ("apellidos", "last_name"),
        ("correo", "email"),
        ("telefono", "telefono"),
    ):
        if campo_api in datos:
            setattr(usuario, campo_modelo, datos[campo_api])
    usuario.especialidad = especialidad
    _guardar(usuario)
    if rol != antes["rol"]:
        _fijar_rol(usuario, rol)
    _ligar_cliente(usuario, cliente)

    despues = _foto(usuario)
    cambios = [campo for campo in antes if antes[campo] != despues[campo]]
    if cambios:
        registrar_auditoria(
            AccionAuditoria.USUARIO_EDITADO,
            autor,
            objeto=usuario,
            detalle={
                "antes": {campo: antes[campo] for campo in cambios},
                "despues": {campo: despues[campo] for campo in cambios},
            },
            request=request,
        )
    return usuario


@transaction.atomic
def activar_usuario(usuario, autor, request=None):
    usuario = Usuario.objects.select_for_update().get(pk=usuario.pk)
    if not usuario.is_active:
        usuario.is_active = True
        usuario.save(update_fields=["is_active"])
        registrar_auditoria(
            AccionAuditoria.USUARIO_ACTIVADO, autor, objeto=usuario, request=request
        )
    return usuario


@transaction.atomic
def desactivar_usuario(usuario, autor, request=None):
    """Desactiva la cuenta. 409 si el usuario intenta desactivarse a sí mismo.

    Una cuenta inactiva no puede entrar y su sesión abierta deja de valer.
    """
    if usuario.pk == autor.pk:
        raise Conflicto(MENSAJE_NO_DESACTIVARSE)
    usuario = Usuario.objects.select_for_update().get(pk=usuario.pk)
    if usuario.is_active:
        usuario.is_active = False
        usuario.save(update_fields=["is_active"])
        registrar_auditoria(
            AccionAuditoria.USUARIO_DESACTIVADO, autor, objeto=usuario, request=request
        )
    return usuario
