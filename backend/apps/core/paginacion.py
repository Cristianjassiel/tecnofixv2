"""Paginación única de la API (sección 5.3)."""

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class PaginacionTecnoFix(PageNumberPagination):
    page_query_param = "pagina"
    page_size_query_param = "porPagina"
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response(
            {
                "items": data,
                "total": self.page.paginator.count,
                "pagina": self.page.number,
                "porPagina": self.get_page_size(self.request),
            }
        )

    def get_paginated_response_schema(self, schema):
        return {
            "type": "object",
            "required": ["items", "total", "pagina", "porPagina"],
            "properties": {
                "items": schema,
                "total": {"type": "integer"},
                "pagina": {"type": "integer"},
                "porPagina": {"type": "integer"},
            },
        }
