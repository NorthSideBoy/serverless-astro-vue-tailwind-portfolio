# Estándar de redacción de interfaz

Este documento define el estándar de redacción para el copy de interfaz en
español del proyecto. Se aplica con prioridad al CMS privado (`/admin/`) y a
los mensajes visibles de `src/lib/admin/`, pero sirve como criterio general
para cualquier texto de interfaz en español.

El contenido editorial público (artículos, secciones del sitio, reseñas y
textos de marca) mantiene su propia voz editorial y no se rige por este
estándar.

Para las reglas de ingeniería que acompañan a estos cambios, consulta
[conventions.md](conventions.md). Para el producto y la audiencia, consulta
[PRODUCT.md](../PRODUCT.md) y [DESIGN.md](../DESIGN.md).

## Cómo leer este documento

- **Obligatorio** (`R-COPY-*`): una violación es un defecto de revisión.
- **Recomendado**: aplicación por defecto; se puede desviar con una razón
  concreta.
- **Opcional**: puede aplicarse si mejora la claridad.

Los identificadores de regla son estables. Cítalos en revisiones cuando el
cambio sea de redacción y no de comportamiento.

## 1. Voz y tono

### R-COPY-01 — Escribe como un panel de administración

El copy debe ser neutro, concreto, preciso y profesional. Cada frase debe decir
qué contiene un módulo, qué hace un control o qué consecuencia tiene una
acción. Si una frase no aporta información ni orienta una decisión, se elimina.

- No usar adjetivos promocionales, exclamaciones, preguntas retóricas,
  humor ni metáforas.
- No usar primera persona del plural (`Actualizamos…`) para describir acciones
  del sistema. Usar pasado impersonal (`Se actualizaron…`) o una descripción
  directa.
- Preferir hechos verificables, cifras y nombres concretos antes que
  abstracciones.

Ejemplos:

| Evitar | Preferir |
| --- | --- |
| `Lo que espera tu revisión.` | `Reseñas pendientes, mensajes sin leer y contenido con avisos.` |
| `Inicio, capítulo por capítulo` | `Mapa de secciones` |
| `La fecha manda: mueve este artículo…` | `Mueve este artículo entre las posiciones…` |
| `Todo al día` | `Sin pendientes` |
| `Herramientas del archivo` | `Datos y copias` |

### R-COPY-02 — Prohíbe el sensacionalismo y el relleno

No usar titulares editoriales, frases de efecto, frases hechas, coletillas
motivacionales ni decoraciones tipográficas sin función.

- Los títulos deben ser sustantivos descriptivos o acciones directas.
- No usar `//` como decoración (`Bandeja // Mensajes`).
- No usar rayas decorativas ni dos puntos para crear un giro dramático.
- No duplicar la misma explicación en varios niveles del mismo bloque. Los
  textos accesibles pueden repetir el significado, pero no la interfaz visible.
- No justificar una acción con fórmulas vagas (`por seguridad`) sin explicar
  qué se conserva, qué se elimina o qué debe hacer el usuario.

### R-COPY-03 — No expongas el stack ni mecanismos internos

El editor no necesita conocer la implementación técnica del sitio. El copy de
interfaz debe describir el comportamiento del producto, no la tecnología que lo
hace funcionar.

No mencionar en texto visible para el usuario:

- proveedores y servicios de infraestructura o analítica (`Cloudflare`,
  `Web Analytics`, `Firestore`, `R2`, `Workers`, `API`, `publicador`), ni
  detalles de su funcionamiento (`beacon`, `edge`, muestreo, agregación,
  bloqueadores, `localStorage`, `Firestore Rules`);
- mecanismos internos de publicación (`compilación`, `compilar`, `build`,
  `despliegue`, variables de entorno, nombres de Workers);
- mensajes crudos de librerías, errores de red o nombres de variables de
  configuración (`PUBLIC_*`).

Excepciones controladas: se puede nombrar una tecnología o formato cuando es
el objeto real de la acción o del campo que el usuario edita, por ejemplo:

- `Editor JSON avanzado` como nombre de una herramienta;
- formatos de archivo (`PNG`, `JPG`, `WebP`, `AVIF`, `SVG`, `PDF`);
- `URL` como tipo de enlace;
- `Continuar con Google` como método real de inicio de sesión;
- `UTC` cuando la fecha lo requiere para ser precisa.

Ejemplos:

| Evitar | Preferir |
| --- | --- |
| `Páginas HTML medidas por el beacon de Cloudflare.` | `Páginas del sitio vistas por los visitantes.` |
| `Peticiones reales en el edge, sin el panel.` | `Solicitudes recibidas por el sitio público, sin contar el panel.` |
| `Los cambios están guardados en Firestore; la web pública se actualiza cuando termina la compilación.` | `Los cambios están guardados. El sitio público se actualizará cuando termine la publicación.` |
| `Elimina el archivo de R2 de forma permanente.` | `Elimina el archivo de forma permanente.` |
| `Configura PUBLIC_ANALYTICS_API_URL para ver el tráfico del sitio.` | `La medición de tráfico no está configurada. Revisa la configuración del panel.` |
| `El publicador no pudo iniciar la compilación. Revisa Cloudflare.` | `No se pudo iniciar la publicación. Revisa la configuración.` |

### R-COPY-04 — Describe comportamiento y consecuencias

Cuando exista una limitación técnica, traduce su efecto a lenguaje de producto.

- Explica qué ve el usuario o qué puede esperar, no cómo se calcula por dentro.
- En métricas, una diferencia entre cifras se explica en una frase funcional:
  `Las páginas vistas pueden ser menores que las solicitudes porque algunos
  navegadores bloquean la medición.`
- Un error de configuración debe decir qué función no está disponible y qué
  hacer, nunca el nombre de una variable o de un servicio.
- Los errores de dependencias externas se traducen en `describeAdminError` o en
  el adaptador correspondiente antes de llegar a la interfaz.

### R-COPY-05 — Guardar no es publicar

El panel debe dejar clara la diferencia entre guardar contenido y actualizar el
sitio público.

- `Guardar` escribe los cambios en el CMS y no los publica.
- `Publicar ahora` solicita la publicación. Es la única acción manual, también
  cuando no hay cambios pendientes (como acción secundaria con la ayuda de que
  es opcional).
- La publicación automática se ejecuta cada 10 minutos si hay cambios
  pendientes.
- No decir que un cambio ya está visible si solo está guardado o si solo se ha
  solicitado la publicación.
- Si la última publicación se solicitó hace menos de 10 minutos y el sitio
  público aún sirve una versión anterior, mostrarla como
  `Publicación solicitada` y no como `Sin cambios pendientes`.
- Si el sitio público sigue sirviendo una versión anterior pasados esos 10
  minutos, mostrarlo como `La última publicación no se ha aplicado`.
- No afirmar que el sitio público «incluye todo el contenido guardado»: solo
  decir que está publicado cuando el manifiesto desplegado coincide.
- Usar estados consistentes: `Guardado`, `Guardado · sin publicar`,
  `Guardado · publicación solicitada`, `Guardado · publicación no aplicada`,
  `Cambios guardados · pendiente de publicación.`,
  `Guardado. Pendiente de publicación.`,
  `Publicación solicitada. El sitio público se actualizará al terminar.`,
  `Cambios guardados sin publicar`, `Sin cambios pendientes`,
  `Publicación solicitada`, `La última publicación no se ha aplicado`,
  `Aún no hay una publicación de referencia`,
  `No se pudo comprobar si hay cambios`, `No se pudo actualizar el estado`,
  `Publicado`, `Programado`.
- Para las horas de estado usar `Última publicación solicitada` y
  `Última revisión automática`; no llamar `Última comprobación` a la pasada
  automática.

Ejemplos:

| Evitar | Preferir |
| --- | --- |
| `Publica para compilar el contenido guardado.` | `Publica para aplicar los cambios guardados.` |
| `Guardar escribe en Firestore; la web se actualiza cuando se compila.` | `Guardar no publica. El sitio público se actualiza al pulsar Publicar ahora o en la siguiente publicación automática (hasta 10 minutos).` |
| `Guardado. Pendiente de compilación.` | `Guardado. Pendiente de publicación.` |
| `Publicar de todos modos` | `Publicar ahora` (acción secundaria cuando no hay cambios pendientes) |
| `Última comprobación` (pasada automática) | `Última revisión automática` |

## 2. Terminología única

### R-COPY-06 — Usa el glosario del proyecto

No alternar sinónimos para un mismo concepto. Si una palabra clara es correcta,
se repite.

| Uso preferido | Evitar | Nota |
| --- | --- | --- |
| `Administración del sitio` / `Administración` | `Archivo editorial` | Nombre visible del CMS. |
| `sitio público` | `portfolio`, `web pública`, `sitio web` | Sitio que ve el visitante. |
| `sección` | `capítulo` | Secciones fijas de la página de inicio. |
| `publicación`, `publicar`, `actualizar el sitio` | `compilación`, `compilar`, `despliegue`, `build`, `publicador` | Comportamiento visible para el editor. |
| `publicación automática` | `revisión automática`, `cron` | Actualización periódica del sitio. |
| `guardar` | `publicar` cuando solo se guarda | No mezclar ambos conceptos. |
| `seleccionar` | `elegir` | Acciones de interfaz. |
| `registro` | `documento`, `item`, `elemento` en el CMS | Entrada de una colección. |
| `archivo` | `medio`, `recurso`, `asset` | Objeto de Almacenamiento. |
| `versión` | `instantánea` | Historial y borradores locales. |
| `solicitud` | `petición` | Métrica de tráfico. |
| `portada` | `placa` | Sección o imagen principal. |
| `correo` | `email` | En textos de interfaz en español. |
| `Bandeja`, `Tablero`, `Métricas`, `Almacenamiento`, `Inicio`, `Ajustes`, `Reseñas`, `Mensajes`, `Artículos`, `Proyectos`, `Experiencia`, `Educación`, `Certificaciones`, `Tecnologías`, `Grupos del stack` | Sin cambios | Nombres estables de módulos y grupos. |
| `Google` | Uso decorativo o proveedor genérico | Solo cuando describe el método real de inicio de sesión. |

### R-COPY-07 — Persona, verbos y formato de controles

- **Botones:** verbo en infinitivo o imperativo breve, en sentence case:
  `Guardar cambios`, `Publicar ahora`, `Eliminar`, `Reintentar`, `Cancelar`.
- **Instrucciones y ayudas:** segunda persona del singular:
  `Selecciona un registro de la lista.`, `Guarda o descarta los cambios antes
  de reordenar.`
- **Resultados del sistema:** pasado impersonal o voz pasiva con `se`:
  `Se actualizaron 2 usos.`, `No se pudo guardar el registro.`
- **Estados y confirmaciones:** participio o sintagma nominal breve:
  `Guardado.`, `Publicación solicitada.`, `Reseña eliminada.`,
  `Sin pendientes`.
- No mezclar `elegir`, `seleccionar` y `escoger` para la misma acción.
- No usar primera persona del plural (`Actualizamos`, `Hemos guardado`).

## 3. Patrones de mensajes

### R-COPY-08 — Títulos, etiquetas y descripciones

- Usar sentence case: solo mayúscula inicial y nombres propios.
- Las etiquetas cortas, botones, chips y badges no llevan punto final.
- Las descripciones, ayudas y frases completas sí llevan punto final.
- Una descripción de panel debe explicar qué contiene o qué hace. Si no aporta
  información, se elimina.
- Usar dos puntos solo para listas, etiquetas o relaciones funcionales, no para
  revelaciones dramáticas.
- No usar rayas como recurso decorativo. Preferir coma, punto o paréntesis.
- Usar comillas angulares `«»` para citar etiquetas o valores de interfaz.
- Usar el carácter `…` para acciones en curso (`Guardando…`), no tres puntos
  separados.
- Escribir con tildes correctas (`sección`, `publicación`, `configuración`) y
  sin tildes en `solo`, `este`, `esta` según la norma actual.

### R-COPY-09 — Estados vacíos y filtros

Los estados vacíos deben distinguir entre:

- colección vacía: qué aparecerá o cómo crear el primer registro;
- filtro sin coincidencias: ajustar la búsqueda o limpiar filtros;
- estado correcto sin trabajo pendiente: `Sin pendientes`;
- dato no disponible: qué falta (`No disponible: faltan las reseñas.`).

Fórmulas aprobadas:

- `Sin pendientes`
- `No hay páginas vistas ni solicitudes registradas en este periodo.`
- `Ajusta la búsqueda o limpia los filtros.`
- `Selecciona un mensaje`
- `Crea el primer registro con el botón Nuevo.`
- `Sin resultados. Ajusta la búsqueda.`

No usar variantes coloquiales como `Todo al día`, `Prueba otra búsqueda` o
`Elige una…` cuando ya existe una fórmula aprobada.

### R-COPY-10 — Progreso, éxito y confirmaciones

- Progreso: `Cargando…`, `Guardando…`, `Publicando…`, `Comprobando…`,
  `Actualizando…`.
- Éxito: mensaje breve en pasado, sin entusiasmo:
  `Cambios guardados.`, `Archivo movido a la papelera.`,
  `Publicación solicitada.`
- Confirmación destructiva: indicar qué se elimina, si afecta al sitio
  publicado, si se conserva una copia y si se puede deshacer. No usar una
  confirmación genérica.
- Si una acción conserva una ruta anterior, decir cuándo se puede borrar:
  `La ruta anterior se conserva hasta que la borres después de publicar el
  sitio.`

### R-COPY-11 — Errores y validación

- Empezar por `No se pudo…` o `No se pudieron…` y nombrar el objeto concreto:
  `No se pudo guardar la reseña.`, `No se pudieron cargar los mensajes.`
- Si el usuario puede actuar, indicar el siguiente paso:
  `Reintentar`, `Recarga la lista antes de guardar.`,
  `Revisa la conexión.`, `Vuelve a iniciar sesión.`
- No culpar al usuario ni usar signos de exclamación.
- Errores de configuración: describir la función no disponible y, si procede,
  pedir revisar la configuración, sin exponer variables ni servicios:
  `La gestión de archivos no está configurada. Revisa la configuración.`
- Los mensajes de `src/components/admin/lib/validation.ts` usan imperativo o
  descripción concreta y las etiquetas de ruta deben ser legibles:
  `Selecciona una proporción válida, por ejemplo 16/10.`,
  `Añade al menos dos elementos.`
- Los mensajes internos de error pueden ser técnicos, pero no deben mostrarse
  sin pasar por un adaptador que los traduzca.

### R-COPY-12 — Accesibilidad

- Un control solo con icono debe tener `aria-label` o `title` con una acción
  concreta: `Abrir el sitio público en una pestaña nueva`,
  `Cerrar vista previa`, `Eliminar reseña`.
- El texto accesible puede ampliar el visible, pero no contradecirlo:
  `Copiar URL pública ES`, `Mensaje anterior`, `Seleccionado`.
- Los textos alternativos describen la imagen de forma breve; los marcadores de
  posición usan `Describe la imagen`.
- Los estados no deben depender solo del color o de una abreviatura; el texto
  debe decir `Publicado`, `Borrador`, `Pendiente`, `Sin publicar`.
- Mantener los `role="status"` y `role="alert"` existentes al cambiar copy.

### R-COPY-13 — Números, formatos y unidades

- Usar los formateadores existentes (`formatTrafficNumber`,
  `formatTrafficShare`, `formatTrafficBytes`, `formatBytes`,
  `formatDate`, `formatRelative`) en lugar de construir cifras o fechas a mano.
- Mantener las unidades con espacio: `10 MB`, `30 días`, `10 minutos`.
- Los formatos de archivo y códigos técnicos se escriben como los define la
  interfaz: `PNG`, `JPG`, `WebP`, `AVIF`, `SVG`, `PDF`, `4xx/5xx`.
- Mantener `UTC` cuando la fecha lo requiera para evitar ambigüedad.
- Los ejemplos de formularios deben ser breves y concretos (`Ej. Arquitectura`,
  `https://…`, `mi-archivo`), no instrucciones largas.

## 4. Reemplazos rápidos

| Evitar | Preferir |
| --- | --- |
| `Cloudflare Web Analytics` | Eliminar la fuente; describir la métrica. |
| `beacon`, `edge`, `muestreo` | Describir la limitación visible solo si afecta la lectura de los datos. |
| `Firestore`, `R2`, `Worker` | `el sitio público`, `el almacenamiento`, `el servicio de publicación`. |
| `compilación`, `compilación pendiente` | `publicación`, `pendiente de publicación`. |
| `despliegue` | `publicación` o `publicar el sitio`. |
| `publicador` | `el servicio de publicación` o simplemente `la publicación`. |
| `Archivo editorial` | `Administración del sitio` / `Administración`. |
| `capítulo` | `sección`. |
| `portfolio`, `web pública` | `sitio público`. |
| `elegir` | `seleccionar`. |
| `instantánea` | `versión`. |
| `placa` | `portada`. |
| `petición` | `solicitud`. |
| `prueba otra búsqueda` | `ajusta la búsqueda`. |
| `Todo al día` | `Sin pendientes` |
| `Al día` (estado de una sección) | `Completa` |
| `Al día` (estado de ajustes globales) | `Configurado` |
| `Bandeja // Mensajes` | `Bandeja` o `Mensajes`. |
| `La fecha manda` | `Mueve este artículo entre las posiciones…` |
| `Guardado. Pendiente de compilación.` | `Guardado. Pendiente de publicación.` |
| `Elimina el archivo de R2…` | `Elimina el archivo…` |

## 5. Checklist de revisión

Antes de cerrar un cambio de copy:

1. ¿Hay alguna mención a tecnología, infraestructura, variables de entorno o
   mecanismos internos que el editor no necesita?
2. ¿Alguna frase es un titular, una metáfora o relleno que se puede eliminar?
3. ¿Se respeta el glosario (`sección`, `sitio público`, `seleccionar`,
   `publicación`, `versión`)?
4. ¿Queda claro si la acción guarda o publica?
5. ¿Los estados vacíos distinguen colección vacía, filtro sin resultados y
   estado correcto?
6. ¿Los errores dicen qué falló y, si aplica, qué hacer después?
7. ¿Los botones, etiquetas y descripciones respetan sentence case, tildes y
   puntuación?
8. ¿Los textos accesibles describen la acción real y coinciden con el texto
   visible?
9. ¿Se actualizaron las expectativas de tests que fijan copy exacto?
10. Ejecutar `npm run lint`, `npm run check` y `npm test`.

## 6. Dónde vive el copy

El copy de interfaz del CMS se reparte entre:

- `src/components/admin/vue/`: títulos, descripciones, ayudas, diálogos,
  estados vacíos y textos de acciones;
- `src/components/admin/lib/`: `collections.ts`, `health.ts`, `siteMap.ts`,
  `validation.ts`, `traffic.ts`, `mediaDraft.ts`, `blocks.ts`;
- `src/lib/admin/`: `analyticsApi.ts`, `publisherApi.ts`, `mediaApi.ts`,
  `repository.ts`, `errors.ts`;
- `src/pages/admin/index.astro`: título de página y mensaje sin JavaScript;
- `src/data/sections/definitions.ts`: etiquetas y ayudas de los campos de las
  secciones;
- `tests/`: expectativas que fijan copy exacto, como
  `tests/admin-media-draft.test.ts` y `tests/admin-ui.test.ts`.

El contenido editorial gestionado vive en Firestore y en
`src/data/sectionSeeds.ts`; no debe confundirse con el copy de interfaz.

## 7. Mantenimiento

Cuando se añada un término nuevo al glosario o se cambie una fórmula de estado,
actualiza este documento en el mismo cambio que el copy y, si existe un test que
fija ese texto, actualiza la expectativa. Si el patrón se repite en varios
módulos, conviértelo en una regla `R-COPY-*` en lugar de dejarlo como una
preferencia local.
