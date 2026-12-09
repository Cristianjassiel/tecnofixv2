"""GET /api/salud/ (sección 5.7): público, sin throttling y sin datos internos."""

import logging

from django.db import DatabaseError, connection
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

registro = logging.getLogger("apps.core.salud")


class SaludSerializer(serializers.Serializer):
    estado = serializers.CharField(
        help_text="`ok` si el servicio funciona; `error` si no."
    )
    base_datos = serializers.ChoiceField(choices=["ok", "error"])


def base_de_datos_responde():
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError:
        registro.exception("La base de datos no responde")
        return False
    return True


class VistaSalud(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_classes = ()

    @extend_schema(
        tags=["salud"],
        summary="Salud del servicio",
        description=(
            "Público y sin límite de peticiones. Lo usa el healthcheck del compose. "
            "No revela versiones, rutas ni configuración."
        ),
        responses={
            200: OpenApiResponse(
                SaludSerializer, description="El servicio y la base responden."
            ),
            503: OpenApiResponse(
                SaludSerializer, description="La base de datos no responde."
            ),
        },
        extensions={"x-permiso": "publico"},
    )
    def get(self, request):
        if base_de_datos_responde():
            return Response({"estado": "ok", "base_datos": "ok"})
        return Response(
            {"estado": "error", "base_datos": "error"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
