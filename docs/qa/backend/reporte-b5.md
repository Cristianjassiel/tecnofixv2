# Reporte de QA y seguridad del backend — fase B5 (pasada final)

Fecha: 14 de diciembre de 2026. Revisión probada: rama `backend-plataforma`, commit `a7b9470`, más los archivos de despliegue que todavía no tienen commit (`prod.py` y `deploy/`). La fase B4 ya estaba aprobada (`reporte-b4.md`).

## 1. Veredicto

**Aprobado.** No hay defectos críticos ni altos abiertos. Quedan 4 abiertos: 1 medio y 3 bajos, ninguno del frontend.

| Gravedad | Abiertos |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Medio | 1 (QA-21) |
| Bajo | 3 (QA-22, QA-23 y QA-24) |

La gravedad de QA-21 es la única discutible: está **pendiente de confirmar por Cristian** (sección 5).

## 2. Alcance y entorno

- Sistema completo en contenedores con Podman, en una copia del repositorio que incluye lo que no tiene commit. Proyecto `tecnofix-qa`, volúmenes nuevos, secretos de `preparar-revision.sh`.
- Todo lo de las secciones 3.2 a 3.6 pasó por `http://localhost:8080`: Nginx, Gunicorn con 3 procesos y PostgreSQL. Donde algo se tomó de la suite y no del 8080, la matriz lo dice.
- Navegador: Chromium sin ventana, con Playwright, a 1280 × 900.
- Las imágenes base ya estaban descargadas y las propias se armaron desde la caché: **no se midió una primera construcción desde cero**. El arranque tardó 26 segundos.

## 3. Matriz de verificación

### 3.1 Revisiones automáticas

| Punto | Resultado | Evidencia |
|---|---|---|
| `check --deploy` con `prod.py`, en el contenedor | Cumple | Solo W004, W008, W012 y W016, las cuatro de la sección 6 de la guía |
| Suite completa contra PostgreSQL | Cumple | 827 pruebas, 0 fallas. Con la prueba nueva (sección 7): 828 pruebas, 0 fallas |
| Cobertura (13.4) | Cumple | 98 a 100 % en `services.py`, `flujo.py`, `permisos.py` y `selectors.py`; 99 % en total |
| `ruff check` y `ruff format --check` | Cumple | Sin errores |
| Contrato | Cumple | Regenerado con `--validate --fail-on-warn`: idéntico a `docs/api/openapi.yaml` |
| `pip-audit` | Cumple | Sin fallas conocidas |
| `bandit` | Cumple | 0 altos, 0 medios, 2 bajos |
| Migraciones | Cumple | Ninguna pendiente ni por crear |

### 3.2 Riesgos de la sección 12, contra el 8080

| Riesgo | Resultado | Evidencia |
|---|---|---|
| Sin sesión | Cumple | Las 55 operaciones no públicas responden 401 `SESION_EXPIRADA` |
| Permisos por rol | Cumple | No fue una muestra: los 31 permisos con los 4 roles, 212 combinaciones, 112 negadas con 403 `SIN_PERMISO`. `me/` publica los mismos permisos que la tabla 7.2 |
| Datos ajenos, cliente | Cumple | maria contra 40 órdenes ajenas (138 peticiones) y joseluis contra 42 (144): siempre 404, con el mismo cuerpo que un folio que no existe |
| Datos ajenos, técnico | Cumple | luis contra 24 y jorge contra 22: 404 al leer, al subir fotos y al cotizar, terminar, diagnosticar o marcar sin reparación. Ninguna orden ajena cambió. Con un cuerpo incompleto responde 400, igual que con un folio inexistente: no revela nada |
| Asignación masiva | Cumple | `folio`, `estado`, `costoFinal`, `garantiaDias`, `aprobada` y otros no cambian nada al crear, editar, diagnosticar ni entregar (cobró 850 aunque se mandó 1). Un administrador no cambia el usuario ni la contraseña de otra cuenta (el acceso al panel lo cubre la suite); recepción no se asciende |
| CSRF | Cumple | Las 31 escrituras con sesión y sin token: 403 `TOKEN_SEGURIDAD_INVALIDO`. Igual con token falso, `Origin` ajeno, `null` o de otro puerto, y con `X-Forwarded-Host` inventada. El inicio de sesión también lo exige |
| Fuerza bruta: bloqueo | Cumple | Al quinto fallo, 429 con `reintentarEn` 900, y la contraseña correcta también se rechaza; otra cuenta sí entra. Con peticiones simultáneas nunca se revisaron más de 5 por usuario ni más de 20 por IP |
| Fuerza bruta: límite por minuto | **Con defecto** | Una por una es exacto (10 pasan, las otras 4 no) y lo comparten los 3 procesos: los tres atendieron peticiones. A la vez se cuelan de más: **QA-21** |
| IP inventada | Cumple | Con una `X-Forwarded-For` distinta en cada petición, la bitácora guarda siempre la dirección real del proxy y no se evita ni el bloqueo ni el límite |
| Bloqueo borrado al llenar la caché | Cumple | No se llenó la caché contra el 8080: lo cubre la suite. La configuración es la de 4.2 |
| Cambios de cuentas sin rastro | Cumple | En el panel las cuentas no tienen campos editables; cambiar, borrar y dar de alta: 403 |
| Peticiones mal armadas | Cumple | JSON cortado, carácter nulo, orden o página no válidos, identificador enorme: 400 o 404 con formato único. El 500 del `charset` de codificación con parámetros es el límite conocido; su página no trae detalles |
| Enumeración | Cumple | Mismo 401 y mismo mensaje exista o no el usuario; recuperar responde 204 en los dos casos. La diferencia de tiempo es un límite conocido y no se midió |
| Sesión | Cumple | `sessionid` con `HttpOnly` y `SameSite=Lax`, 8 horas. Después de cerrar sesión, la cookie vieja da 401 |
| Fotos | Cumple | HTML, SVG, GIF, WebP, PNG cortado, vacía y 5 MB + 1 byte: 400. De 7 MB: 413 de Nginx con el formato único. Una válida de 5,078,444 bytes se guarda y se descarga idéntica. Nombre aleatorio de 32 caracteres, aunque el original traiga rutas |
| `/media/` y `/static/` | Cumple | Sin listado (404). 13 formas de salirse de la carpeta: 400, 404 o la página de la aplicación; nunca un archivo del servidor |
| Exportaciones | Cumple | Lo cubre la suite. En el 8080 solo se revisó que el PDF de Ingresos se descarga |
| Errores sin detalles | Cumple | Sin rutas, consultas ni nombres internos. Con la base apagada: 503 en `/api/salud/` y 500 genérico con formato único |
| Cabeceras y CSP | Cumple | Las cuatro cabeceras en 27 rutas, incluidos 301, 302, 401, 403, 404, 405 y 413, y 502 con la API apagada. En los 400 y 414 que responde el propio Nginx se vio la CSP; de las otras tres no quedó evidencia. En el navegador, la CSP bloqueó un script en línea y una petición a otro sitio |
| Host no permitido | Cumple | La API responde 400. El enlace de recuperación usa siempre `FRONTEND_URL` |
| `/api/docs/` y `/api/schema/` | Cumple | 404, también para el administrador |
| Bitácora | Cumple | Por la API, ningún método de escritura funciona; en el panel, 403. No guarda contraseñas: se buscaron las usadas en las pruebas |
| Secretos | Cumple | La clave de Django y la contraseña de la base no aparecen en ninguna capa de las dos imágenes, en el repositorio ni en los registros. `deploy/.env` nace con permisos 600 |

### 3.3 Contenedores

| Punto | Resultado | Evidencia |
|---|---|---|
| Sin root | Cumple | API como `tecnofix` (10001) y Nginx como `nginx` (101), sin privilegios; la API no puede escribir su código. Mailpit sí corre como root dentro de su contenedor, que es de Podman sin root; el documento no pide otra cosa |
| Sin depuración | Cumple | `config.settings.prod`, `DEBUG` falso |
| Puertos | Cumple | Solo 8080 y 8025, los dos en 127.0.0.1 |
| Espera a dependencias sanas | Cumple | La API arrancó cuando la base estuvo sana, y Nginx cuando lo estuvo la API |
| Se recupera | Cumple | Al apagar y encender la API o la base, vuelve solo (6 y 2 segundos) |
| `down` sin `--volumes` y `up` | Cumple | La foto subida sigue ahí, idéntica |
| Protección del `deploy/.env` de desarrollo | Cumple | Sin `MODO_DESPLIEGUE=revision` o sin clave, la API termina con un mensaje claro |
| Comandos de la sección 5 de la guía | Cumple | `crear_administrador` funciona; quitar el superusuario responde `1`. `createsuperuser` se corrió con `--noinput` |

### 3.4 Guion de la guía (sección 4), en el navegador

| Paso | Resultado | Lo que se observó |
|---|---|---|
| 1 Recepción | Cumple | «María» encuentra a María López Hernández. Folio 1045 y ticket con **Imprimir** |
| 2 Técnico | Cumple | #1002 en **Mi panel**. «carga» llena 300 y 350; con 150 el total es 800. Queda en «Esperando aprobación» |
| 3 Cliente | Cumple | Desglose de la #1001 por 1,400 y aviso del cobro de 150 si rechaza. Al aprobar, «En reparación» |
| 4 Entrega | Cumple | `1003` y Enter abre la orden. Monto de 850 ya calculado; ticket con fecha, método y monto |
| 5 Calificación | Cumple | 5 estrellas a la #1005. Después, y al recargar, solo lectura |
| 6 Reportes | Cumple | Los 850 de la #1003 ya cuentan en el día. Gráfica, tabla y `tecnofix-ingresos-2026-12.pdf` |
| 7 Auditoría | Cumple | Los accesos de la demo y el reporte exportado, con fecha e IP |
| Devolución | Cumple | La #1004 cobra solo 150 |
| Garantía | Cumple | La #1005 la ofrece y crea la orden; la #1006 no, y forzada por la API da 409 |
| Sin reparación | Cumple | luis, la #1011 pasa a «Rechazado» |
| Bloqueo | Cumple | «Demasiados intentos. Intenta de nuevo en 15 min.» |

**Consola y red.** Ninguna violación de la CSP ni error de JavaScript durante el guion, ni respuestas 5xx. Los 4xx fueron los esperados: el 401 de `me/` al abrir sin sesión y los provocados por la prueba. Al abrir Equipos como técnico hay un 403 de `/api/clientes/`: es F6-20, ya conocido. En el panel, Chrome avisa «unload is not allowed», que viene de Django y no afecta.

**Datos reales, no simulados.** 77 peticiones a `/api/` en el guion; los folios, estados y montos que se compararon coinciden con la API. El código de los simulados no está en el paquete compilado.

### 3.5 Recuperar contraseña y recarga

| Punto | Resultado | Evidencia |
|---|---|---|
| Recuperación de punta a punta | Cumple | joseluis pide el correo, llega a Mailpit y el enlace abre el formulario. La contraseña anterior ya no sirve, la nueva sí, y el enlace usado se rechaza |
| Recargar rutas internas | Cumple | `/tecnico`, `/ordenes`, `/ordenes/1002`, su ticket, `/equipos` y `/mis-ordenes`: 200 y la misma pantalla |
| Foto en el navegador | Cumple | Vista previa y foto guardada de 4.8 MB, visibles con la CSP puesta |

### 3.6 Copias de la matriz de permisos

Código, documento técnico, documento de permisos y frontend son idénticos. La copia del frontend tiene ahora su prueba.

## 4. Defectos

### QA-21 · Medio · Los límites de peticiones se pueden pasar con peticiones simultáneas

- **Dueño:** back-autenticacion (`apps/cuentas/views.py`, límites `login` y `recuperar`). No lo introdujo el despliegue.
- **Pasos:** con los contadores limpios, mandar a la vez 15 inicios de sesión correctos desde la misma computadora, cada uno con su propia cookie y su token. Repetir con `recuperar/`.
- **Esperado (8.3 y 4.2):** 10 inicios de sesión por minuto y 5 recuperaciones por hora, por IP.
- **Obtenido:**

| Prueba | Pasan |
|---|---|
| 14 inicios de sesión, uno tras otro | 10 |
| 15 a la vez | 15 |
| 30 a la vez | 21 |
| 6 tandas de 3 a la vez | 18 de 18 |
| 7 recuperaciones, una tras otra | 5 |
| 20 a la vez | 8 |

- **Causa (leída en el código):** el límite de Django REST Framework lee el contador, lo aumenta y lo guarda en pasos separados. Dos procesos que lo leen al mismo tiempo pisan el registro del otro.
- **Por qué es medio:** no permite probar más contraseñas. El bloqueo, que es el control principal, es exacto también con peticiones simultáneas: 5 por usuario y 20 por IP. Lo que se gana es entrar o pedir correos más seguido de lo permitido. En la revisión el sistema solo se abre en la propia computadora.

### QA-22 · Bajo · Por `http://127.0.0.1:8080` la página abre, pero nadie puede entrar

- **Dueño:** back-despliegue (`deploy/compose.yaml`).
- **Pasos:** abrir `http://127.0.0.1:8080/login` y entrar como `maria`.
- **Esperado:** que entre, porque `ALLOWED_HOSTS` acepta esa dirección, o que la guía avise que no sirve.
- **Obtenido:** 403, «Tu sesión de seguridad caducó. Recarga la página.», y recargar no lo arregla. `CSRF_TRUSTED_ORIGINS` solo trae `http://localhost:8080`.
- **Mientras tanto:** usar siempre `localhost`, como dice la guía.

### QA-23 · Bajo · La guía no avisa que `preparar_demo` no quita los bloqueos ni los límites

- **Dueño:** back-despliegue (`deploy/README.md`).
- **Pasos:** bloquear una cuenta, correr `preparar_demo --no-input` e intentar entrar.
- **Esperado:** que la guía lo advierta; dice que el comando «borra todo lo que haya en la base».
- **Obtenido:** sigue bloqueada, con 429 y `reintentarEn` de 831. Lo mismo con el bloqueo de la IP, que deja fuera a **todas** las cuentas, y con la recuperación. Tampoco menciona el límite de 5 recuperaciones por hora, que un ensayo repetido puede agotar antes de la demo.
- **Para quitarlos,** en la copia de la revisión (comprobado):

```bash
podman compose -f deploy/compose.yaml exec api python manage.py shell -v 0 -c "from django.core.cache import cache; cache.clear()"
```

### QA-24 · Bajo · Falta de ortografía al subir una foto vacía

- **Dueño:** back-flujo-ordenes (campo `imagen` de las evidencias).
- **Pasos:** subir un archivo de 0 bytes como evidencia.
- **Esperado:** «El archivo enviado está vacío.»
- **Obtenido:** «El archivo enviado está vació.» El texto viene de la traducción de Django REST Framework.

**Del frontend:** ningún defecto nuevo. Siguen abiertos los 8 bajos de `docs/qa/frontend/reporte-f6.md`.

## 5. Pendiente de confirmar por Cristian

1. **QA-21 es medio y no alto.** Se siguió el criterio de QA-20: el bloqueo por cuenta y por IP se conserva. Si se considera que pasar un límite de peticiones es saltarse una regla de seguridad, sería alto y **el veredicto cambiaría a no aprobado** hasta corregirlo.
2. QA-21 a QA-24 quedan anotados sin corregir.
3. Se agregó una prueba a la suite (sección 7).

## 6. Observaciones, no son defectos

- **IP de la bitácora.** Con Podman sin root, todos los accesos muestran la misma dirección interna (`10.89.1.5` en esta prueba, la del contenedor de Nginx) y no la de quien entra. Conviene saberlo en el paso 7 de la demo. También significa que 20 fallos en total bloquean el acceso de todos durante 15 minutos.
- **Fotos sin sesión.** Quien tenga la dirección exacta de una foto la ve sin entrar. Es el diseño de la sección 12: la protege el nombre aleatorio.
- **Lista de «Mis órdenes» (frontend).** Si maria ya está en esa pantalla y recepción le registra una orden, pulsar el menú no la actualiza; recargar sí. Ningún documento lo define. El guion no lo necesita.
- **Nombres de prueba en el paquete (frontend).** El compilado trae los nombres y correos de cuatro cuentas de demostración, de `ProveedorDeSesion.jsx`. No hay contraseñas ni se usan.

## 7. Pruebas agregadas

`backend/tests/test_permisos.py`: `test_codigo_igual_a_la_copia_del_frontend` compara la matriz del código con `frontend/src/domain/auth/permisos.js`. Ninguna prueba existente cambió. QA-21 no lleva prueba: depende del instante exacto y fallaría a ratos.

## 8. Lo que no se probó

- La primera construcción sin imágenes descargadas, y la revisión sin internet.
- El plan B (`iniciar.sh`, `iniciar.ps1`) y cualquier cosa en Windows o con Docker.
- La integración continua en GitHub.
- `HTTPS=1` con un certificado. Solo se vio que `check --deploy` deja entonces W005, W008 y W021.
- El diálogo de impresión, otros navegadores, pantallas de celular y Lighthouse.
- El acceso desde otro equipo de la red: se deduce que no es posible, porque los puertos solo escuchan en 127.0.0.1.
- El arranque solo después de reiniciar la computadora.
