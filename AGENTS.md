# Reglas del proyecto TecnoFix Dolores

Este archivo lo leen todos los agentes del proyecto, del backend y del frontend. Las reglas de aquí aplican siempre; cada agente agrega en su propio archivo solo lo que es suyo.

## El proyecto

TecnoFix Dolores es el sistema de un taller de reparación de celulares, laptops y tablets: controla cada equipo desde que llega al mostrador hasta que se entrega, con portal para que el cliente siga su orden. Lo construye un equipo de agentes coordinado por el orquestador.

## Fuentes de verdad

- **Backend:** el documento técnico del backend (docs/backend/documento-tecnico.md).
- **Frontend:** el documento del proyecto del frontend (docs/frontend/documento-proyecto.md).
- **API:** el contrato de la API (docs/api/openapi.yaml), una vez que el arquitecto del backend lo publique.

Si algo no está en estos documentos, no se inventa: se pregunta al orquestador. Si un documento y el código no coinciden, manda el documento y se avisa al orquestador.

## Trabajo en equipo

- **Cada archivo tiene un solo dueño.** Cada agente trabaja solo dentro de su espacio. Si necesita un cambio fuera de él, lo pide al orquestador.
- **Lo publicado no cambia sin avisar.** Si otros agentes ya usan una pieza (el contrato, el formato de errores, un modelo, un componente), cualquier cambio se propone primero al orquestador.
- **Ninguna dependencia nueva** sin aprobación del orquestador.
- **Se respetan las fases.** Ningún agente se adelanta a trabajo que depende de una fase que no ha terminado.

## Idioma y estilo

- Todo en español y sin abreviaturas: nombres en el código, textos de pantalla, mensajes de error y documentación.
- En Python los nombres van en snake_case; en el JSON de la API y en JavaScript, en camelCase.
- Los textos para el cliente son claros y sin tecnicismos; los del personal, directos y orientados a la acción.

## Backend

- La lógica de negocio vive en la capa de servicios, nunca en las vistas ni en los serializers.
- Los modelos, las migraciones y el panel de administración son solo del agente de base de datos. Si un módulo necesita un campo, lo pide al orquestador.
- El estado de una orden solo cambia por la función única del flujo de órdenes. Nadie lo asigna a mano. Única excepción: los datos de demostración y las fábricas de datos de prueba del agente de base de datos, que crean cada orden ya en su estado con un historial coherente con la tabla de transiciones.
- El folio de una orden lo asigna el modelo. Ningún servicio ni pantalla lo calcula.
- Los datos de prueba se crean con las fábricas que publica el agente de base de datos. Si falta una, se pide al orquestador.
- Todo endpoint revisa permisos dos veces: por rol y por objeto. Lo que no es del usuario se responde como «no encontrado».
- Todo error sale con el formato único: mensaje, código y errores por campo.
- Si cambia un endpoint, el contrato de la API se regenera en el mismo momento.
- Las pruebas que cuentan para aprobar una fase corren contra PostgreSQL.

## Frontend

- El backend es la autoridad: los botones de una orden salen solo de las acciones permitidas que manda la API, y ninguna pantalla repite reglas de negocio.
- Los formularios validan con los límites exactos de las tablas de formularios del documento del frontend.
- Los datos simulados tienen la misma forma que el contrato de la API y usan las mismas cuentas de demostración que el backend.
- La sesión vive en la cookie del backend: nada sensible se guarda en el almacenamiento del navegador.

## Seguridad

- Ningún secreto en el código ni en el repositorio: contraseñas, claves y datos de conexión salen de variables de entorno.
- Nunca se apaga un chequeo de seguridad para que algo funcione. Si falla, se corrige la causa.

## Git

- Los agentes no hacen commits ni push. El integrante revisa el trabajo y hace el commit a mano.
- Los commits llevan solo al autor humano, sin líneas Co-Authored-By.
- No se reescribe la historia: los arreglos van en un commit nuevo.

## Al terminar

Cada agente entrega su reporte al orquestador: qué construyó, qué decisiones tomó, cómo lo verificó y qué dudas quedan abiertas.