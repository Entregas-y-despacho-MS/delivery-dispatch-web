import { useState } from "react";
import { Route } from "lucide-react";

import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { PageHeader } from "@/shared/components/common/page-header";
import { FiltrosIndicador, CampoIndicador, CLASE_SELECT_INDICADOR, SelectorPeriodo } from "./filtros-indicador";
import { Button } from "@/shared/components/ui/button";
import { parseApiError } from "@/shared/lib/api-error";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { usePlanificacion } from "../hooks/use-planificacion";
import { useCoberturaPorZona } from "../hooks/use-planificacion-zonas";
import { mensajeErrorPlanificacion } from "../planificacion.reglas";
import { formatearEntero } from "../indicadores.reglas";
import type { OpcionIndicador } from "../types/indicadores.types";
import { PlanificacionCola } from "./planificacion-cola";
import { CoberturaPorZona, ResumenPlanificacion, TendenciaPlanificacion } from "./planificacion-paneles";

function CargandoResumen() {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" aria-label="Cargando cobertura de planificación">
      <Skeleton className="h-56 rounded-2xl" />
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

function FiltroZonaPorId({ zona, onAplicar }: { zona: number | null; onAplicar: (zona: number | null) => void }) {
  const [valor, setValor] = useState(zona?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);

  const aplicar = () => {
    const texto = valor.trim();
    if (texto === "") {
      setError(null);
      onAplicar(null);
      return;
    }
    const id = Number(texto);
    if (!/^\d+$/.test(texto) || !Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) {
      setError("Ingresa un ID de zona entero entre 1 y 2 147 483 647.");
      return;
    }
    setError(null);
    onAplicar(id);
  };

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <input
          id="planificacion-zona"
          aria-label="ID de zona"
          aria-describedby="planificacion-zona-ayuda"
          aria-invalid={error !== null || undefined}
          className={`${CLASE_SELECT_INDICADOR} min-w-0 flex-1`}
          inputMode="numeric"
          pattern="[0-9]*"
          value={valor}
          onChange={(event) => {
            setValor(event.currentTarget.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              aplicar();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={aplicar}>Aplicar</Button>
      </div>
      <p id="planificacion-zona-ayuda" className="text-xs text-muted-foreground">
        El ID aparece como «Zona #» en la cola. Déjalo vacío para consultar todas las zonas.
      </p>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function PlanificacionTablero({ zonas, errorZonas, cargandoZonas, onReintentarZonas, modoFiltroZona = "catalogo" }: {
  zonas: readonly OpcionIndicador[];
  errorZonas: unknown | null;
  cargandoZonas: boolean;
  onReintentarZonas: () => void;
  modoFiltroZona?: "catalogo" | "id";
}) {
  const tablero = usePlanificacion();
  const { filtros, problema, reporte, casos } = tablero;
  const reportesZona = useCoberturaPorZona(filtros, zonas, problema === null && filtros.zona === null);
  const errorZonaReporte = reportesZona.find((consulta) => consulta.isError)?.error ?? null;
  const zonaSeleccionadaDisponible = filtros.zona !== null && !zonas.some((zona) => zona.id === filtros.zona);
  const totalCasos = casos.data?.meta.total;
  const desajusteConteos = Boolean(
    reporte.data && totalCasos !== undefined && !reporte.isFetching && !casos.isFetching &&
    !reporte.isPlaceholderData && !casos.isPlaceholderData && totalCasos !== reporte.data.unrouted,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reportes / Planificación"
        title="Planificación y rutas"
        icon={Route}
        description="Antes de salir: ¿tenemos rutas confirmadas para toda la demanda?"
      />

      <FiltrosIndicador
        prefijo="planificacion"
        desde={filtros.desde}
        hasta={filtros.hasta}
        problema={problema}
        onPeriodo={(cambios) => tablero.actualizar({ desde: cambios.desde ?? filtros.desde, hasta: cambios.hasta ?? filtros.hasta })}
        hayFiltros={tablero.hayFiltros}
        onLimpiar={tablero.limpiarFiltros}
        onRefrescar={() => void tablero.recargar()}
        refrescando={reporte.isFetching || casos.isFetching}
        acciones={(
          <SelectorPeriodo
            id="planificacion-periodo-rapido"
            desde={filtros.desde}
            hasta={filtros.hasta}
            onCambiar={(rango) => tablero.actualizar(rango)}
          />
        )}
      >
        <CampoIndicador id="planificacion-zona" etiqueta={modoFiltroZona === "id" ? "ID de zona" : "Zona"}>
          {modoFiltroZona === "id" ? (
            <FiltroZonaPorId
              key={`${filtros.desde}:${filtros.hasta}:${filtros.turno ?? ""}:${filtros.zona ?? ""}`}
              zona={filtros.zona}
              onAplicar={(zona) => tablero.actualizar({ zona })}
            />
          ) : (
            <select
              id="planificacion-zona"
              aria-label="Zona"
              className={CLASE_SELECT_INDICADOR}
              value={filtros.zona === null ? "" : String(filtros.zona)}
              onChange={(event) => tablero.actualizar({ zona: event.target.value ? Number(event.target.value) : null })}
              disabled={cargandoZonas && zonas.length === 0}
            >
              <option value="">Todas las zonas</option>
              {zonaSeleccionadaDisponible && <option value={filtros.zona!}>Zona #{filtros.zona} (sin catálogo actual)</option>}
              {zonas.map((zona) => <option key={zona.id} value={zona.id}>{zona.nombre}</option>)}
            </select>
          )}
        </CampoIndicador>
        <CampoIndicador id="planificacion-turno" etiqueta="Turno">
          <select
            id="planificacion-turno"
            aria-label="Turno"
            className={CLASE_SELECT_INDICADOR}
            value={filtros.turno ?? ""}
            onChange={(event) => tablero.actualizar({ turno: event.target.value === "" ? null : event.target.value as "morning" | "afternoon" })}
          >
            <option value="">Todos los turnos</option>
            <option value="morning">Mañana</option>
            <option value="afternoon">Tarde</option>
          </select>
        </CampoIndicador>
      </FiltrosIndicador>

      {errorZonas !== null && (
        <ErrorAlert title="No pudimos cargar las zonas" error={errorZonas}
          description={mensajeErrorPlanificacion(parseApiError(errorZonas), "el catálogo de zonas")}
          onRetry={onReintentarZonas} isRetrying={cargandoZonas} />
      )}

      {problema ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          Corrige el rango para consultar el snapshot, la tendencia y la cola.
        </p>
      ) : (
        <>
          {reporte.isError ? (
            <ErrorAlert title="No pudimos cargar la cobertura de Planificación" error={reporte.error}
              description={mensajeErrorPlanificacion(parseApiError(reporte.error), "la cobertura de Planificación")}
              onRetry={() => void reporte.refetch()} isRetrying={reporte.isFetching} />
          ) : reporte.isLoading || !reporte.data ? (
            <CargandoResumen />
          ) : (
            <div className={reporte.isPlaceholderData ? "space-y-5 opacity-60 transition-opacity" : "space-y-5"} aria-busy={reporte.isFetching}>
              <ResumenPlanificacion reporte={reporte.data} />
              <div className="grid gap-5 xl:grid-cols-2">
                <TendenciaPlanificacion
                  reporte={reporte.data}
                  cargando={reporte.isLoading}
                  error={null}
                  onReintentar={() => void reporte.refetch()}
                  reintentando={reporte.isFetching}
                />
                {modoFiltroZona === "id" ? (
                  <CoberturaPorZona
                    zonas={filtros.zona === null ? [] : [{ id: filtros.zona, nombre: `Zona #${filtros.zona}` }]}
                    reportes={filtros.zona === null || reporte.isPlaceholderData ? [] : [reporte.data]}
                    cargando={reporte.isPlaceholderData}
                    error={null}
                    onReintentar={() => void reporte.refetch()}
                    reintentando={reporte.isFetching}
                    mensajeSinZonas="Ingresa un ID de zona para ver su cobertura histórica."
                  />
                ) : filtros.zona === null ? (
                  <CoberturaPorZona
                    zonas={zonas}
                    reportes={reportesZona.map((consulta) => consulta.data)}
                    cargando={reportesZona.some((consulta) => consulta.isLoading)}
                    error={errorZonaReporte}
                    onReintentar={() => void Promise.all(reportesZona.map((consulta) => consulta.refetch()))}
                    reintentando={reportesZona.some((consulta) => consulta.isFetching)}
                  />
                ) : (
                  <section className="flex flex-col justify-center gap-2 rounded-2xl border bg-card p-5 shadow-sm" aria-label="Cobertura por zona">
                    <h2 className="text-lg font-semibold">Cobertura por zona</h2>
                    <p className="text-sm text-muted-foreground">El resumen y la tendencia ya están filtrados a la zona seleccionada.</p>
                  </section>
                )}
              </div>
            </div>
          )}

          {desajusteConteos && (
            <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              El total de la cola cambió mientras cargaban los datos. Actualiza para sincronizar el resumen y el detalle.
            </p>
          )}

          <PlanificacionCola
            casos={casos.data}
            zonas={zonas}
            cargando={casos.isLoading}
            ocupado={casos.isFetching}
            error={casos.isError ? casos.error : null}
            pagina={filtros.pagina}
            totalSinRuta={reporte.data?.unrouted ?? null}
            sinSnapshot={reporte.data?.nd === "no_snapshot"}
            onPagina={tablero.setPagina}
            onReintentar={() => void casos.refetch()}
          />
        </>
      )}
      <p className="sr-only" aria-live="polite">
        {reporte.data && !reporte.isFetching && reporte.data.value !== null
          ? "Cobertura " + reporte.data.value + " por ciento, " + formatearEntero(reporte.data.unrouted) + " sin ruta."
          : ""}
      </p>
    </div>
  );
}
