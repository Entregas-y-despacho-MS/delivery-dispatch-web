import { ArrowRight } from "lucide-react";

import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";
import { parseApiError } from "@/shared/lib/api-error";
import { useServicio } from "../hooks/use-servicio";
import { formatearEntero, formatearMomento, formatearPorcentaje, mensajeErrorIndicador, metaAprobada, ND, SIN_DATOS } from "../indicadores.reglas";
import { accionSugerida, causaNdOtd, deCadaCien, hayFiltrosServicio } from "../servicio.reglas";
import { CampoIndicador, CLASE_SELECT_INDICADOR, FiltrosIndicador, SelectorPeriodo } from "./filtros-indicador";
import { ServicioCasos } from "./servicio-casos";
import { FueraDePlazo, LecturaServicio, TendenciaServicio, ZonasPrioritarias } from "./servicio-paneles";
import { TarjetaKpi } from "./tarjeta-kpi";

/**
 * Dashboard Servicio y promesas (ST-383.3, ES-383): ¿estamos cumpliendo la hora ofrecida al cliente? Todo sale de
 * GET /reports/otd y sus subrutas; el color lo decide el back contra la regla vigente (ES-388).
 */
export function ServicioTablero() {
  const servicio = useServicio();
  const { filtros, problema, resumen, tendencia, zonas: porZona, opciones, casos } = servicio;
  const zonasFiltro = opciones.data?.zonas ?? [];
  const nivelesFiltro = opciones.data?.niveles ?? [];
  const datos = resumen.data;
  const clases = datos?.promise?.breakdown ?? null;
  const evaluacion = datos?.evaluation ?? null;
  const meta = metaAprobada(evaluacion)?.meta ?? null;

  const valor = !datos ? ND : datos.empty ? SIN_DATOS : formatearPorcentaje(datos.metrics.percentage);
  const sinEvaluacion = datos?.filtered
    ? "Este corte por nivel o estado no es el indicador: se muestra sin compararlo con la meta."
    : causaNdOtd(datos?.nd?.reason) ?? undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Reportes / Servicio</p>
          <h1 className="text-3xl font-bold tracking-tight">Servicio y promesas</h1>
          <p className="text-sm text-muted-foreground">La pregunta principal: ¿estamos cumpliendo la hora ofrecida al cliente?</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <SelectorPeriodo id="servicio-periodo" desde={filtros.desde} hasta={filtros.hasta} onCambiar={servicio.actualizar} />
          {datos && (
            <p className="text-[11px] text-muted-foreground">
              Regla {datos.ruleVersion} · calculado {formatearMomento(datos.asOf)}
            </p>
          )}
        </div>
      </div>

      <FiltrosIndicador
        prefijo="servicio"
        desde={filtros.desde}
        hasta={filtros.hasta}
        problema={problema}
        onPeriodo={servicio.actualizar}
        hayFiltros={hayFiltrosServicio(filtros)}
        onLimpiar={servicio.limpiarFiltros}
        onRefrescar={() => void servicio.recargar()}
        refrescando={resumen.isFetching || opciones.isFetching}
        acciones={(
          <Button type="button" size="sm" variant="secondary" onClick={() => (filtros.detalle ? servicio.cerrarDetalle() : servicio.abrirDetalle())}>
            {filtros.detalle ? "Ocultar detalle" : "Ver detalle"} <ArrowRight aria-hidden />
          </Button>
        )}
      >
        <CampoIndicador id="servicio-zona" etiqueta="Zona">
          <select id="servicio-zona" className={CLASE_SELECT_INDICADOR} value={filtros.zona ?? ""}
            onChange={(e) => servicio.actualizar({ zona: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Todas</option>
            {zonasFiltro.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
            {zonasFiltro.length === 0 && !opciones.isLoading && <option value="__sin-zonas" disabled>Sin zonas en el período</option>}
          </select>
        </CampoIndicador>
        <CampoIndicador id="servicio-nivel" etiqueta="Nivel de servicio">
          <select id="servicio-nivel" className={CLASE_SELECT_INDICADOR} value={filtros.nivel ?? ""}
            onChange={(e) => servicio.actualizar({ nivel: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Todos</option>
            {nivelesFiltro.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
            {nivelesFiltro.length === 0 && !opciones.isLoading && <option value="__sin-niveles" disabled>Sin niveles en el período</option>}
          </select>
        </CampoIndicador>
      </FiltrosIndicador>

      {problema === null && opciones.isError && (
        <ErrorAlert title="No pudimos cargar los filtros de Servicio" error={opciones.error}
          description={mensajeErrorIndicador(parseApiError(opciones.error), "los filtros de Servicio")}
          onRetry={() => opciones.refetch()} isRetrying={opciones.isFetching} />
      )}

      {problema !== null ? null : resumen.isError ? (
        <ErrorAlert title="No pudimos cargar el OTD" error={resumen.error}
          description={mensajeErrorIndicador(parseApiError(resumen.error), "el indicador de servicio")}
          onRetry={() => resumen.refetch()} isRetrying={resumen.isFetching} />
      ) : (
        <div className={resumen.isPlaceholderData ? "space-y-5 opacity-60 transition-opacity" : "space-y-5"} aria-busy={resumen.isFetching}>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <TarjetaKpi
              codigo="KPI 01"
              titulo="Entrega dentro de promesa"
              valor={valor}
              cargando={resumen.isLoading}
              evaluacion={evaluacion}
              sinEvaluacion={sinEvaluacion}
              frase={datos && datos.metrics.percentage !== null ? deCadaCien(datos.metrics.percentage) : undefined}
              detalle={datos && !datos.empty
                ? `${formatearEntero(datos.metrics.numerator)} a tiempo / ${formatearEntero(datos.metrics.denominator)} promesas vencidas · n = ${formatearEntero(datos.metrics.n)}`
                : undefined}
              tendencia={tendencia.data?.points.map((p) => p.percentage)}
              accion={accionSugerida(evaluacion?.status ?? null, clases)}
            />
            <TendenciaServicio
              tendencia={tendencia.data}
              meta={meta}
              cargando={tendencia.isLoading}
              error={tendencia.isError ? tendencia.error : null}
              onReintentar={() => void tendencia.refetch()}
              reintentando={tendencia.isFetching}
            />
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <FueraDePlazo clases={clases} cargando={resumen.isLoading} onVerCasos={(resultado) => servicio.abrirDetalle(resultado)} />
            <ZonasPrioritarias
              desglose={porZona.data}
              meta={meta}
              cargando={porZona.isLoading}
              error={porZona.isError ? porZona.error : null}
              onReintentar={() => void porZona.refetch()}
              reintentando={porZona.isFetching}
              onElegirZona={(zona) => servicio.actualizar({ zona })}
            />
          </div>
          {filtros.detalle && (
            <ServicioCasos
              casos={casos.data}
              cargando={casos.isLoading}
              ocupado={casos.isFetching}
              error={casos.isError ? casos.error : null}
              resultado={filtros.resultado}
              pagina={filtros.pagina}
              onResultado={(resultado) => servicio.actualizar({ resultado })}
              onPagina={servicio.setPagina}
              onReintentar={() => void casos.refetch()}
              onCerrar={servicio.cerrarDetalle}
            />
          )}
          {datos && clases && !datos.empty && (
            <LecturaServicio clases={clases} denominador={datos.metrics.denominator} excluidas={datos.metrics.excludedCancellations.count} />
          )}
        </div>
      )}
    </div>
  );
}
