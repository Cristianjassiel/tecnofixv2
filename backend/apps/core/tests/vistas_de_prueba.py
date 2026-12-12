"""Vistas y rutas que solo existen en las pruebas del núcleo.

Cada vista provoca un tipo de error de la tabla 5.4 o pagina una lista, para
comprobar las reglas comunes sin depender de los módulos de negocio.
"""

from django.core.exceptions import PermissionDenied as PermisoDenegadoDeDjango
from django.core.exceptions import ValidationError as ErrorDeValidacionDeDjango
from django.http import Http404
from django.urls import path
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import exceptions, serializers
from rest_framework.authentication import SessionAuthentication
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.errores import Conflicto, SinPermiso, TransicionInvalida


class SerializerDePrueba(serializers.Serializer):
    numero_serie = serializers.CharField(min_length=4)
    telefono = serializers.RegexField(
        r"^\d{10}$", error_messages={"invalid": "Diez dígitos."}
    )
    precio = serializers.DecimalField(max_digits=8, decimal_places=2)

    def validate(self, datos):
        if datos.get("numero_serie") == "REPETIDO":
            raise serializers.ValidationError("El equipo ya existe.")
        return datos


class AutenticacionQueExigeCsrf(SessionAuthentication):
    """Revisa el CSRF como lo hace SessionAuthentication con un usuario con sesión."""

    def authenticate(self, request):
        self.enforce_csrf(request)


class VistaQueFalla(APIView):
    """GET /prueba/error/<tipo>/ provoca la excepción indicada."""

    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request, tipo):
        excepciones = {
            "conflicto": Conflicto(),
            "conflicto-con-mensaje": Conflicto("Elimina primero sus equipos."),
            "transicion": TransicionInvalida(),
            "sin-permiso-de-negocio": SinPermiso(),
            "validacion-django": ErrorDeValidacionDeDjango(
                {"numero_serie": ["Ya existe un equipo con ese número de serie."]}
            ),
            "validacion-django-general": ErrorDeValidacionDeDjango(
                "No se puede guardar."
            ),
            "no-autenticado": exceptions.NotAuthenticated(),
            "autenticacion-fallida": exceptions.AuthenticationFailed(),
            "permiso-denegado": exceptions.PermissionDenied(),
            "permiso-denegado-django": PermisoDenegadoDeDjango(),
            "csrf": exceptions.PermissionDenied("CSRF Failed: CSRF token missing."),
            "no-encontrado": exceptions.NotFound(),
            "http404": Http404(),
            "demasiadas": exceptions.Throttled(wait=41.2),
            "metodo": exceptions.MethodNotAllowed("PUT"),
            "inesperado": ValueError("detalle interno que nunca debe salir"),
        }
        raise excepciones[tipo]


class VistaConValidacion(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def post(self, request):
        serializador = SerializerDePrueba(data=request.data)
        serializador.is_valid(raise_exception=True)
        return Response(serializador.validated_data)


class VistaConSesion(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        return Response({"hola": "mundo"})


class VistaConCsrfDeDrf(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = (AutenticacionQueExigeCsrf,)

    def post(self, request):
        return Response({"guardado": True})


@method_decorator(csrf_protect, name="dispatch")
class VistaConCsrfManual(APIView):
    """Como el login: protegida a mano con csrf_protect (sección 8.1)."""

    permission_classes = (AllowAny,)
    authentication_classes = ()

    def post(self, request):
        return Response({"guardado": True})


class VistaPaginada(GenericAPIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request):
        elementos = [
            {"id": numero, "nombre_completo": f"Cliente {numero}"}
            for numero in range(1, 251)
        ]
        pagina = self.paginate_queryset(elementos)
        return self.get_paginated_response(pagina)


urlpatterns = [
    path("prueba/error/<slug:tipo>/", VistaQueFalla.as_view()),
    path("prueba/validacion/", VistaConValidacion.as_view()),
    path("prueba/sesion/", VistaConSesion.as_view()),
    path("prueba/csrf-drf/", VistaConCsrfDeDrf.as_view()),
    path("prueba/csrf-manual/", VistaConCsrfManual.as_view()),
    path("prueba/lista/", VistaPaginada.as_view()),
]

handler400 = "apps.core.errores.error_400"
handler404 = "apps.core.errores.error_404"
handler500 = "apps.core.errores.error_500"
