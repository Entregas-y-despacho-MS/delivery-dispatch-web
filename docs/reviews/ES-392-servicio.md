# ES-392 — revisión de integración del tablero Servicio

Fecha: 2026-11-30

Jira: [ES-392](https://joanmarceloriverossoria.atlassian.net/browse/ES-392)

Implementación web: `feature/st-383.4-integracion-servicio` desde `develop` (`a07a1c7`).

## Descripción de Jira

> Responsable: Sergio. Contrastar vista y API con casos reales de puntual, tardío, abierto vencido y sin datos; verificar filtros, navegación, permisos y versión de meta, registrar defectos y corregir únicamente los de integración frontend. Revisar que el diseño no convierta totales de apoyo en KPI principales. Bloqueada por: ST-1.2, ST-1.3 y estado semántico de ST-6.2 para aceptación final. Bloquea: cierre de HU-1. Terminado: revisión web documentada y criterios comunes satisfechos.
>
> Referencia de planificación: ST-1.4 en el documento de nuevas historias. Las dependencias se registran también como vínculos reales de Jira.

Jira muestra ES-391, ES-390 y ES-410 como finalizadas. El contrato se contrastó con el controlador y DTO actuales del servicio; `docs/API.md` y `docs/openapi.json` de web todavía no incluyen estas rutas OTD.

## Hallazgos y cambios frontend

| Hallazgo | Corrección | Evidencia |
| --- | --- | --- |
| La ruta admite a coordinadores y supervisores, pero al montar la página pedía los catálogos `/delivery-zones` y `/service-levels`, restringidos a coordinador/root. | Las opciones de zona y nivel salen de `GET /reports/otd/breakdown` (`by=zone` y `by=serviceLevel`) para el rango seleccionado, sin recortar la consulta con los filtros actuales. El controlador OTD permite coordinador, supervisor y root. | Prueba web: solicita ambos desgloses y no llama a los catálogos. |
| Si fallaban tendencia o desglose por zona, el panel se quedaba en skeleton sin indicar el error ni permitir recuperación. | Se muestran alertas contextualizadas y un botón de reintento por panel. | Pruebas web de fallo/reintento de tendencia y fallo de desglose. |
| Los tipos de respuesta web no representaban todos los campos de los DTO actuales. | Se incorporaron datos de primer intento, filtros aplicados, fecha base, zona horaria, metadatos y conteos omitidos por la UI. | `npm run typecheck` y respuestas de prueba alineadas con los DTO. |

## Cotejo visual y semántico

Se revisó `mockup-dashboard/2026-11-25-01-servicio-7kpis.svg`. El mockup indica que sus valores son de ejemplo. Se conserva un solo KPI principal, “Entrega dentro de promesa”; los casos fuera de plazo y sus clases se muestran como desglose de apoyo. El frontend no toma del mockup porcentajes, muestras, nombres de zona ni metas.

La tarjeta principal usa `metrics.percentage` y `evaluation` del API. Presenta la meta y su versión solo cuando el backend devuelve una regla vigente. Un corte por nivel no se evalúa contra esa meta. `null` se representa como `N/D` o “Sin datos”; no como 0 %.

## Matriz de revisión

| Escenario | Comportamiento esperado | Prueba automatizada |
| --- | --- | --- |
| Puntual | Etiqueta “A tiempo”, enlace al despacho y sin retraso artificial | `permite consultar un caso puntual desde el detalle general` |
| Tardío | Resultado “Tardía”, minutos vencidos y navegación al despacho | `permite abrir un caso tardío y navegar a su despacho` |
| Abierto vencido | Sigue dentro del denominador, se ofrece el atajo del panel y se abre el caso correcto | `«Ver abiertos vencidos» abre los casos de ese resultado con enlace al despacho` |
| Sin cohorte | “Sin datos”; no inventa 0 % | `una cohorte vacía se presenta como Sin datos y no como cero por ciento` |
| Historial incompleto | `N/D` con causa, nunca cero | `N/D nunca es cero: muestra la causa` |
| Filtros | Zona, nivel y rango se reflejan en URL y consultas; las opciones no se reducen al seleccionar una zona | `carga las opciones de filtros...` y `los filtros van a la URL...` |
| Permisos | El frontend no llama a catálogos coordinator-only; resumen OTD documenta 403 con explicación | Pruebas de opciones OTD y acceso denegado |
| Meta/versionado | Estado, meta, crítico y `ruleVersionId` del servidor se presentan sin recálculo local | `con regla vigente usa el estado que calcula el back y muestra la meta` |
| Fallos de paneles secundarios | El fallo muestra error y permite reintentar | Pruebas de tendencia y desglose |
| Totales de apoyo | No se presentan como KPI principales | `mantiene los totales fuera de plazo como apoyo y conserva un único KPI principal` |

El servicio mantiene cobertura HTTP/PostgreSQL en `delivery-dispatch-svc/test/otd-promise-history.e2e-spec.ts`: contiene casos de cohorte vacía, historial incompleto, las cuatro clases de resultado, filtros, desglose y autorización de coordinador/supervisor. Esa suite no reemplaza el cotejo de la UI con una instancia viva.

## Validación ejecutada y pendiente

- `./node_modules/.bin/vitest run scripts/servicio-promesas.test.tsx --reporter=dot --silent`: **16 pruebas aprobadas**.
- `npm run typecheck`: aprobado.
- Smoke HTTP local: intentado contra `http://127.0.0.1:3001/api/reports/otd?...`; no hay servidor escuchando (curl devolvió HTTP 000 / conexión rechazada).
- `docker ps`: bloqueado por denegación de acceso al socket Docker/Colima.

Por eso los datos de los tests web son payloads controlados basados en el contrato; **no se afirma que sean datos reales del proyecto**. El cotejo solicitado con casos reales de una API autenticada queda pendiente de poder levantar el servicio y su PostgreSQL. Al retomar, validar la pantalla con los cuatro casos y con una sesión de coordinador y otra de supervisor antes de dar por aceptada ES-392.
