import { useLocation } from "react-router-dom";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { parseApiError } from "@/shared/lib/api-error";
import { CAUSAS, GRAVEDADES, causaNdCalidad, causaPrincipal, fraseCalidad, hayFiltrosCalidad } from "../calidad.reglas";
import { useCalidad } from "../hooks/use-calidad";
import { formatearEntero, formatearPorcentaje, mensajeErrorIndicador, ND, SIN_DATOS } from "../indicadores.reglas";
import type { CausaIncidencia, GravedadIncidencia } from "../types/calidad.types";
import type { OpcionIndicador } from "../types/indicadores.types";
import { CampoIndicador, CLASE_SELECT_INDICADOR, FiltrosIndicador, SelectorPeriodo } from "./filtros-indicador";
import { CausasCalidad, EventosCalidad } from "./calidad-paneles";
import { TarjetaKpi } from "./tarjeta-kpi";

/**
 * Dashboard Calidad (ST-385.3, ES-385): medimos despachos afectados y luego abrimos causas y casos. No muestra
 * reclamos, calificaciones ni reprogramaciones como KPI principal. El estado lo decide el back (ES-388).
 */
export function CalidadTablero({ zonas, errorZonas = null, cargandoZonas = false, onReintentarZonas }: {
  zonas: OpcionIndicador[];
  errorZonas?: unknown | null;
  cargandoZonas?: boolean;
  onReintentarZonas?: () => void;
}) {
  const location = useLocation();
  const calidad = useCalidad();
  const { filtros, problema, reporte } = calidad;
  const datos = reporte.data;
  const kpi = datos?.kpi;
  const hayErrorZonas = errorZonas !== null && errorZonas !== undefined;
  const evaluacion = datos?.evaluation ?? null;

  const valor = !kpi ? ND : !kpi.available ? ND : kpi.value === null ? SIN_DATOS : formatearPorcentaje(kpi.value);
  const recortado = Boolean(filtros.causa || filtros.gravedad || filtros.intento !== null);
  const sinEvaluacion = kpi && !kpi.available
    ? causaNdCalidad(kpi.reason) ?? undefined
    : recortado ? "Un filtro de causa, gravedad o intento recorta el numerador: el corte no se compara con la meta." : undefined;
  const principal = datos ? causaPrincipal(datos.summary.byCause) : null;
  const accion = principal && (evaluacion?.status === "critical" || evaluacion?.status === "warning")
    ? `Atacar la causa principal: ${CAUSAS[principal].etiqueta.toLowerCase()}`
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Reportes / Calidad</p>
          <h1 className="text-3xl font-bold tracking-tight">Calidad e incidencias</h1>
          <p className="text-sm text-muted-foreground">Medimos despachos afectados; luego abrimos los motivos y los casos.</p>
          <p className="text-xs text-muted-foreground">El período se determina por el inicio de ejecución. Zona horaria: {datos?.period.timeZone ?? "America/La_Paz"}.</p>
        </div>
        <SelectorPeriodo id="calidad-periodo" desde={filtros.desde} hasta={filtros.hasta} onCambiar={calidad.actualizar} />
      </div>

      {hayErrorZonas ? (
        <ErrorAlert
          title="No pudimos cargar las zonas"
          error={errorZonas}
          description="El catálogo no respondió; este filtro está deshabilitado. Si ya tenías una zona aplicada, se conserva en los resultados hasta reintentar el catálogo."
          onRetry={onReintentarZonas}
          isRetrying={cargandoZonas}
        />
      ) : null}

      <FiltrosIndicador
        prefijo="calidad"
        desde={filtros.desde}
        hasta={filtros.hasta}
        problema={problema}
        onPeriodo={calidad.actualizar}
        hayFiltros={hayFiltrosCalidad(filtros)}
        onLimpiar={calidad.limpiarFiltros}
        onRefrescar={() => void calidad.recargar()}
        refrescando={reporte.isFetching}
      >
        <CampoIndicador id="calidad-zona" etiqueta="Zona">
          <select id="calidad-zona" className={CLASE_SELECT_INDICADOR} value={filtros.zona ?? ""} disabled={cargandoZonas || hayErrorZonas}
            onChange={(e) => calidad.actualizar({ zona: e.target.value ? Number(e.target.value) : null })}>
            <option value="">{hayErrorZonas ? "Zonas no disponibles" : cargandoZonas && zonas.length === 0 ? "Cargando zonas…" : "Todas"}</option>
            {zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
          </select>
        </CampoIndicador>
        <CampoIndicador id="calidad-causa" etiqueta="Causa">
          <select id="calidad-causa" className={CLASE_SELECT_INDICADOR} value={filtros.causa ?? ""}
            onChange={(e) => calidad.actualizar({ causa: (e.target.value || null) as CausaIncidencia | null })}>
            <option value="">Todas</option>
            {Object.entries(CAUSAS).map(([valor, { etiqueta }]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </select>
        </CampoIndicador>
        <CampoIndicador id="calidad-gravedad" etiqueta="Gravedad">
          <select id="calidad-gravedad" className={CLASE_SELECT_INDICADOR} value={filtros.gravedad ?? ""}
            onChange={(e) => calidad.actualizar({ gravedad: (e.target.value || null) as GravedadIncidencia | null })}>
            <option value="">Todas</option>
            {Object.entries(GRAVEDADES).map(([valor, { etiqueta }]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </select>
        </CampoIndicador>
      </FiltrosIndicador>

      {problema !== null ? null : reporte.isError ? (
        <ErrorAlert title="No pudimos cargar la calidad" error={reporte.error}
          description={mensajeErrorIndicador(parseApiError(reporte.error), "el indicador de calidad")}
          onRetry={() => reporte.refetch()} isRetrying={reporte.isFetching} />
      ) : (
        <div className={reporte.isPlaceholderData ? "space-y-5 opacity-60 transition-opacity" : "space-y-5"} aria-busy={reporte.isFetching}>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <TarjetaKpi
              codigo="KPI 03"
              titulo="Despachos con incidencia"
              valor={valor}
              cargando={reporte.isLoading}
              evaluacion={recortado ? null : evaluacion}
              sinEvaluacion={sinEvaluacion}
              frase={datos && kpi?.available ? fraseCalidad(datos.summary.affectedDispatchCount, datos.summary.startedDispatchCount) : undefined}
              detalle={datos && kpi && kpi.numerator !== null && kpi.denominator !== null
                ? `Despachos afectados: ${formatearEntero(datos.summary.affectedDispatchCount)} · iniciados: ${formatearEntero(datos.summary.startedDispatchCount)} · eventos: ${formatearEntero(datos.summary.eventCount)} · n = ${formatearEntero(kpi.n)}`
                : undefined}
              tendencia={calidad.tendencia}
              tendenciaLabel={`Tendencia de la tasa de despachos afectados, de más antiguo a más reciente: ${calidad.tendencia.map((v) => v === null ? "sin dato" : formatearPorcentaje(v)).join(", ")}.`}
              accion={accion}
            />
            <CausasCalidad resumen={datos?.summary} cargando={reporte.isLoading} onElegirCausa={(causa) => calidad.actualizar({ causa })} />
          </div>
          <EventosCalidad
            eventos={datos?.events}
            cargando={reporte.isLoading}
            ocupado={reporte.isFetching}
            pagina={filtros.pagina}
            orden={filtros.orden}
            onPagina={calidad.setPagina}
            onOrden={(orden) => calidad.actualizar({ orden })}
            returnTo={`${location.pathname}${location.search}`}
          />
          {datos && (
            <aside className="rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm">
              <p className="font-semibold text-primary">Lectura correcta</p>
              <p className="text-muted-foreground">
                La tarjeta usa despachos únicos ({datos.summary.affectedDispatchCount} afectados). Las barras describen eventos ({datos.summary.eventCount}); no se suman como si fueran pedidos diferentes.
                {(datos.summary.withoutStartEventCount ?? 0) > 0 && ` ${datos.summary.withoutStartEventCount} despachos salieron sin evento de inicio y quedan fuera de la cohorte.`}
              </p>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
