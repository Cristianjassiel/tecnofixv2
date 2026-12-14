# Reporte de QA y seguridad del backend — fase B5 (pasada final)

Fecha: 14 de diciembre de 2026. Este reporte junta tres revisiones del mismo día:

- **Pasada original:** rama `backend-plataforma`, commit `a7b9470`, más los archivos de despliegue, entonces sin commit (`prod.py` y `deploy/`). Revisó el sistema completo.
- **Vuelta de comprobación:** rama `qa-21-24`, commit `881ce87`, más las correcciones de QA-21 y QA-24, sin commit. Solo revisó QA-21 a QA-24, la suite y una duda sobre los límites (sección 4). Lo que salió de ella lleva la marca **«vuelta»**; todo lo demás es de la pasada original y no se repitió.
- **Segunda vuelta:** la misma rama, más la corrección de QA-25, también sin commit. Solo comprobó QA-25, con la suite y **no en el 8080**. Lleva la marca **«segunda vuelta»**.

La fase B4 ya estaba aprobada (`reporte-b4.md`).

## 1. Veredicto

**Aprobado.** No hay defectos críticos ni altos abiertos. No queda ningún defecto del backend abierto: QA-21 a QA-25 están cerrados.

| Gravedad | Pasada original | Vuelta | Ahora |
|---|---|---|---|
| Crítico | 0 | 0 | 0 |
| Alto | 0 | 0 | 0 |
| Medio | 1 (QA-21) | 1 (QA-25) | 0 |
| Bajo | 3 (QA-22, QA-23 y QA-24) | 0 | 0 |

| Defecto | Gravedad | Estado |
|---|---|---|
| QA-21 | Medio, confirmado por Cristian | Corregido y comprobado |
| QA-22 | Bajo | Cerrado: la guía ya lo avisa. El comportamiento no cambió |
| QA-23 | Bajo | Cerrado: la guía ya lo avisa y trae el comando. El comportamiento no cambió |
| QA-24 | Bajo | Corregido y comprobado |
| QA-25 | Medio | Corregido y comprobado con la suite, no en el 8080 |

## 2. Alcance y entorno

- Sistema completo en contenedores con Podman, en una copia del repositorio que incluye lo que no tiene commit. Proyecto `tecnofix-qa`, volúmenes nuevos, secretos de `preparar-revision.sh`.
- Todo lo de las secciones 3.2 a 3.6 pasó por `http://localhost:8080`: Nginx, Gunicorn con 3 procesos y PostgreSQL. Donde algo se tomó de la suite y no del 8080, la matriz lo dice.
- Navegador: Chromium sin ventana, con Playwright, a 1280 × 900.
- Las imágenes base ya estaban descargadas y las propias se armaron desde la caché: **no se midió una primera construcción desde cero**. El arranque tardó 26 segundos.

**Vuelta.** Copia nueva del repositorio con los archivos sin seguimiento, imágenes reconstruidas con `--build` y los volúmenes `tecnofix-qa_*` de la pasada original. `limites.py`, `views.py` y `serializers.py` del contenedor son idénticos a los del repositorio. Antes de probar se corrió `preparar_demo`, se vació la caché y se crearon 40 cuentas de prueba, que ya no están. La bandeja de correos de la prueba usó el puerto 18025, solo en la copia, porque el Mailpit de desarrollo ocupaba el 8025.

## 3. Matriz de verificación

### 3.1 Revisiones automáticas

| Punto | Resultado | Evidencia |
|---|---|---|
| `check --deploy` con `prod.py`, en el contenedor | Cumple | Solo W004, W008, W012 y W016, las cuatro de la sección 6 de la guía |
| Suite completa contra PostgreSQL | Cumple | 827 pruebas, 0 fallas. Con la prueba nueva (sección 7): 828 pruebas, 0 fallas. **Vuelta:** 832 pruebas, 0 fallas, en 204 segundos. **Segunda vuelta:** 838 pruebas, 0 fallas |
| Cobertura (13.4) | Cumple | 98 a 100 % en `services.py`, `flujo.py`, `permisos.py` y `selectors.py`; 99 % en total |
| `ruff check` y `ruff format --check` | Cumple | Sin errores. **Vuelta:** igual, 170 archivos. **Segunda vuelta:** igual, 171 archivos |
| Contrato | Cumple | Regenerado con `--validate --fail-on-warn`: idéntico a `docs/api/openapi.yaml`. **Vuelta y segunda vuelta:** igual |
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
| Fuerza bruta: bloqueo | Cumple | Al quinto fallo, 429 con `reintentarEn` 900, y la contraseña correcta también se rechaza; otra cuenta sí entra. Con peticiones simultáneas nunca se revisaron más de 5 por usuario ni más de 20 por IP. **Vuelta:** sigue exacto: 20 fallos a la vez contra una cuenta, 5 revisados (3 de 3 veces); por IP, 20 revisados y un solo bloqueo, también con 48 a la vez desde 6 sesiones |
| Fuerza bruta: límites de `login` y `recuperar` | Cumple | Pasada original: uno por uno era exacto, pero a la vez se colaban de más (QA-21). **Vuelta:** sin sesión ya es exacto también a la vez: pasan 10 y 5. Con una sesión iniciada la cuenta era aparte (QA-25). **Segunda vuelta, con la suite y no en el 8080:** con sesión o sin ella cuenta la IP, y pasan 10 y 5 |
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

- **Estado:** corregido y comprobado en la vuelta. Cristian confirmó la gravedad media.
- **Dueño:** back-autenticacion (`apps/cuentas/views.py`, límites `login` y `recuperar`). No lo introdujo el despliegue.
- **Pasos:** con los contadores limpios, mandar a la vez 15 inicios de sesión correctos desde la misma computadora, cada uno con su propia cookie y su token. Repetir con `recuperar/`.
- **Esperado (8.3 y 4.2):** 10 inicios de sesión por minuto y 5 recuperaciones por hora, por IP.
- **Obtenido:**

| Prueba | Pasaban (original) | Pasan (vuelta) |
|---|---|---|
| 14 inicios de sesión, uno tras otro | 10 | 10 |
| 15 a la vez | 15 | 10, en 5 de 5 veces |
| 30 a la vez | 21 | 10, en 5 de 5 veces |
| 6 tandas de 3 a la vez | 18 de 18 | 10 de 18, en 3 de 3 veces |
| 7 recuperaciones, una tras otra | 5 | 5 |
| 20 a la vez | 8 | 5, en 5 de 5 veces |

- **Causa (leída en el código):** el límite de Django REST Framework lee el contador, lo aumenta y lo guarda en pasos separados. Dos procesos que lo leen al mismo tiempo pisan el registro del otro.
- **Por qué es medio:** no permite probar más contraseñas. El bloqueo, que es el control principal, es exacto también con peticiones simultáneas: 5 por usuario y 20 por IP. Lo que se gana es entrar o pedir correos más seguido de lo permitido. En la revisión el sistema solo se abre en la propia computadora.
- **Comprobación (vuelta):**
  - Todos los 429 traen `mensaje`, `codigo` `DEMASIADAS_SOLICITUDES` y `reintentarEn`, igual a la cabecera `Retry-After`. Al pasar ese tiempo vuelven a entrar exactamente 10.
  - En el registro de la API, con más de 1,800 respuestas, no hubo ningún error 500. Al terminar, ningún candado tomado ni en espera y ninguna transacción abierta.
  - Las pruebas nuevas detectan el defecto: en una copia sin el arreglo pasan 30 de 30 accesos y 20 de 20 recuperaciones, y fallan en 3 de 3 corridas. La del candado (`test_el_turno_se_suelta…`) pasa con y sin el arreglo: solo cuida que el turno no dure de más.

### QA-22 · Bajo · Por `http://127.0.0.1:8080` la página abre, pero nadie puede entrar

- **Estado:** cerrado en la vuelta. La guía lo avisa en las secciones 2 y 8, que era una de las dos salidas esperadas. Por el 8080 sigue igual que antes y como dice la guía: por `127.0.0.1` la página abre (200) y el acceso da 403; por `localhost` entra.
- **Dueño:** back-despliegue (`deploy/compose.yaml`).
- **Pasos:** abrir `http://127.0.0.1:8080/login` y entrar como `maria`.
- **Esperado:** que entre, porque `ALLOWED_HOSTS` acepta esa dirección, o que la guía avise que no sirve.
- **Obtenido:** 403, «Tu sesión de seguridad caducó. Recarga la página.», y recargar no lo arregla. `CSRF_TRUSTED_ORIGINS` solo trae `http://localhost:8080`.
- **Qué hacer:** usar siempre `localhost`, como dice la guía.

### QA-23 · Bajo · La guía no avisa que `preparar_demo` no quita los bloqueos ni los límites

- **Estado:** cerrado en la vuelta. La sección 2 de la guía explica los tres casos, cuánto duran y cómo quitarlos. Comprobado en el 8080: el bloqueo de una cuenta, el de la IP (que deja fuera a todas) y el límite de recuperación siguen después de `preparar_demo` y se quitan con el comando de la guía, que no cambia la cantidad de órdenes, cuentas ni registros de la bitácora.
- **Dueño:** back-despliegue (`deploy/README.md`).
- **Pasos:** bloquear una cuenta, correr `preparar_demo --no-input` e intentar entrar.
- **Esperado:** que la guía lo advierta; dice que el comando «borra todo lo que haya en la base».
- **Obtenido:** sigue bloqueada, con 429 y `reintentarEn` de 831. Lo mismo con el bloqueo de la IP, que deja fuera a **todas** las cuentas, y con la recuperación. Tampoco menciona el límite de 5 recuperaciones por hora, que un ensayo repetido puede agotar antes de la demo.
- **Para quitarlos,** en la copia de la revisión (comprobado):

```bash
podman compose -f deploy/compose.yaml exec api python manage.py shell -v 0 -c "from django.core.cache import cache; cache.clear()"
```

### QA-24 · Bajo · Falta de ortografía al subir una foto vacía

- **Estado:** corregido y comprobado en la vuelta. Por el 8080, un archivo de 0 bytes (PNG o JPG) da 400 con «El archivo enviado está vacío.» y no guarda nada. Una foto válida entra (201) y se descarga idéntica; un GIF sigue dando «Sube una foto JPG o PNG.» Su prueba falla sin el arreglo.
- **Dueño:** back-flujo-ordenes (campo `imagen` de las evidencias).
- **Pasos:** subir un archivo de 0 bytes como evidencia.
- **Esperado:** «El archivo enviado está vacío.»
- **Obtenido:** «El archivo enviado está vació.» El texto viene de la traducción de Django REST Framework.

### QA-25 · Medio · Con una sesión iniciada, el límite de accesos cuenta por usuario y no por IP

Encontrado en la vuelta. Ya era así antes de QA-21: es el comportamiento normal de Django REST Framework.

- **Estado:** corregido y comprobado en la segunda vuelta, **con la suite contra PostgreSQL y no en el 8080**. Cristian pidió corregirlo y decidió que los dos límites cuenten siempre por IP.
- **Dueño:** back-autenticacion (`apps/cuentas/limites.py`, la clave con la que cuenta).
- **Pasos:** con la caché limpia, hacer 12 accesos correctos desde la misma computadora, cada uno sin sesión previa. Después, repetir `login/` con la cookie de una de esas sesiones.
- **Esperado (8.3):** «10 por minuto por IP», con sesión o sin ella.
- **Obtenido en la vuelta, en el 8080 y antes del arreglo:** cada cuenta con sesión tenía su propio contador, aparte del de la IP.

| Prueba, desde una sola IP | Pasaban |
|---|---|
| 12 accesos sin sesión | 10 |
| 13 más con una sesión, con la IP ya agotada | 10 |
| 10 cuentas que entran y repiten el acceso, en 16 segundos | 110 |
| 6 recuperaciones sin sesión y 7 más con la sesión de un cliente | 5 y 5 |
| 5 recuperaciones sin sesión y 60 más con 10 sesiones | 55 |

- **Recuperar contraseña:** hacía lo mismo. Los documentos solo dicen «5 por hora»; Cristian lo definió: 5 por hora por IP.
- **Por qué es medio:** se usó el mismo criterio que Cristian confirmó para QA-21. No permite probar más contraseñas: con 6 sesiones y 48 fallos a la vez se revisaron 5 de una misma cuenta y 20 por IP, igual que sin sesión. Además hace falta tener una cuenta; sin sesión no se puede pasar el límite. Lo que se gana es entrar más seguido y mandar más correos de recuperación.
- **Comprobación (segunda vuelta),** en dos copias iguales salvo por el arreglo, 3 corridas de cada una:

| Prueba, desde una sola IP | Sin el arreglo | Con el arreglo |
|---|---|---|
| Las 6 pruebas de `test_limites_por_ip.py` | Fallan las 6 | Pasan las 6 |
| Las 3 pruebas de QA-21 | Pasan las 3 | Pasan las 3 |
| 30 accesos a la vez, cada uno con su sesión | Pasan 30 | Pasan 10 |
| 20 recuperaciones a la vez, cada una con su sesión | Pasan 20 | Pasan 5 |

Las dos últimas filas son pruebas propias de QA, hechas solo en las copias.

**Del frontend:** ningún defecto nuevo. Siguen abiertos los 8 bajos de `docs/qa/frontend/reporte-f6.md`.

## 5. Pendiente de confirmar por Cristian

Nada. De QA-21 a QA-25 no queda ninguna decisión abierta.

## 6. Observaciones, no son defectos

- **IP de la bitácora.** Con Podman sin root, todos los accesos muestran la misma dirección interna (`10.89.1.5` en esta prueba, la del contenedor de Nginx) y no la de quien entra. Conviene saberlo en el paso 7 de la demo. También significa que 20 fallos en total bloquean el acceso de todos durante 15 minutos.
- **Fotos sin sesión.** Quien tenga la dirección exacta de una foto la ve sin entrar. Es el diseño de la sección 12: la protege el nombre aleatorio.
- **Lista de «Mis órdenes» (frontend).** Si maria ya está en esa pantalla y recepción le registra una orden, pulsar el menú no la actualiza; recargar sí. Ningún documento lo define. El guion no lo necesita.
- **Nombres de prueba en el paquete (frontend).** El compilado trae los nombres y correos de cuatro cuentas de demostración, de `ProveedorDeSesion.jsx`. No hay contraseñas ni se usan.

**Límites conocidos,** aceptados por Cristian. QA no los probó:

- **Plan B (SQLite).** Si varias personas inician sesión bien en el mismo instante, alguna puede recibir un 429 de más. La cuenta no queda bloqueada. Está en la sección 3 de `deploy/README.md`.
- **Límites generales `anon` y `user`.** Tienen la misma carrera que tenía QA-21 y se quedan igual: no protegen contraseñas ni correos.
- **Caché con más de 10,000 entradas.** Dos limpiezas simultáneas podrían dar un error 500 aislado. Es un análisis del código, no algo que se haya visto.

Efecto de QA-25 en la revisión: como todos comparten la misma IP, los 10 accesos por minuto y las 5 recuperaciones por hora son para todo el grupo, aunque alguien ya tenga sesión.

## 7. Pruebas agregadas

`backend/tests/test_permisos.py`: `test_codigo_igual_a_la_copia_del_frontend` compara la matriz del código con `frontend/src/domain/auth/permisos.js`. Ninguna prueba existente cambió. En la pasada original se anotó que QA-21 no llevaría prueba, porque dependería del instante exacto.

**Vuelta:** QA-21 sí tiene prueba, de back-autenticacion: `apps/cuentas/tests/test_limites_simultaneos.py`, con hilos contra PostgreSQL. No falla a ratos: pasó en la suite completa y falló en 3 de 3 corridas sin el arreglo. QA-24 tiene la suya en `apps/ordenes/tests/test_ordenes.py`. QA no agregó pruebas.

**Segunda vuelta:** QA-25 tiene las suyas, de back-autenticacion: las 6 de `apps/cuentas/tests/test_limites_por_ip.py`. Todas fallan sin el arreglo. QA no agregó pruebas.

## 8. Lo que no se probó

- La primera construcción sin imágenes descargadas, y la revisión sin internet.
- El plan B (`iniciar.sh`, `iniciar.ps1`) y cualquier cosa en Windows o con Docker.
- La integración continua en GitHub.
- `HTTPS=1` con un certificado. Solo se vio que `check --deploy` deja entonces W005, W008 y W021.
- El diálogo de impresión, otros navegadores, pantallas de celular y Lighthouse.
- El acceso desde otro equipo de la red: se deduce que no es posible, porque los puertos solo escuchan en 127.0.0.1.
- El arranque solo después de reiniciar la computadora.
- **En la vuelta:** no se repitieron las secciones 3.2 a 3.6 salvo lo marcado, ni la cobertura, `pip-audit`, `bandit` y `check --deploy`. Tampoco se probaron los límites con el plan B (SQLite), la misma carrera en los límites generales (`anon` y `user`), la caché con más de 10,000 entradas ni el límite de recuperación hasta que pasa su hora.
- **En la segunda vuelta:** QA-25 no se comprobó en el 8080, por decisión de Cristian: no se reconstruyó el sistema. El arreglo no se ha visto pasando por Nginx; la suite sí cubre la cabecera `X-Forwarded-For` como la deja un proxy.
