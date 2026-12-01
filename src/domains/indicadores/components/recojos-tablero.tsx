import { useLocation } from "react-router-dom";

import { useRecojos } from "../hooks/use-recojos";
import { escribirFiltrosRecojos, hayTendenciaMixtaRma } from "../recojos.reglas";
import { FiltrosIndicador, SelectorPeriodo } from "./filtros-indicador";
import { SeccionCitas, SeccionRma } from "./recojos-secciones";

/**
 * Dashboard Recojos y devoluciones (ST-387.3, ES-387): dos flujos físicos, dos relojes y dos decisiones. Cada
 * sección consulta, filtra, carga y falla por su cuenta; el período es común.
 */
export function RecojosTablero() {
  const location = useLocation();
  const recojos = useRecojos();
  const { filtros, problema } = recojos;
  const lecturaMixta = hayTendenciaMixtaRma(recojos.tendenciaRma);
  const filtrosRetorno = escribirFiltrosRecojos(filtros, new URLSearchParams()).toString();
  const returnTo = `${location.pathname}?${filtrosRetorno}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Reportes / Recojos y RMA</p>
          <h1 className="text-3xl font-bold tracking-tight">Recojos y devoluciones</h1>
          <p className="text-sm text-muted-foreground">Dos flujos físicos, dos relojes y dos decisiones diferentes.</p>
        </div>
        <SelectorPeriodo id="recojos-periodo" desde={filtros.desde} hasta={filtros.hasta} onCambiar={recojos.actualizarPeriodo} />
      </div>

      <FiltrosIndicador
        prefijo="recojos"
        desde={filtros.desde}
        hasta={filtros.hasta}
        problema={problema}
        onPeriodo={recojos.actualizarPeriodo}
        hayFiltros={false}
        onLimpiar={() => undefined}
        onRefrescar={() => void recojos.recargar()}
        refrescando={recojos.citas.isFetching || recojos.rma.isFetching}
      />

      {problema === null && (
        <div className="grid gap-5 xl:grid-cols-2">
          <SeccionCitas
            consulta={recojos.citas}
            filtros={filtros}
            almacenes={recojos.almacenes}
            tendencia={recojos.tendenciaCitas}
            onFiltro={recojos.actualizarCitas}
            onPagina={(paginaCita) => recojos.setPagina({ paginaCita })}
            onLimpiar={recojos.limpiarCitas}
            returnTo={returnTo}
          />
          <SeccionRma
            consulta={recojos.rma}
            filtros={filtros}
            almacenes={recojos.almacenes}
            tendencia={recojos.tendenciaRma}
            onFiltro={recojos.actualizarRma}
            onPagina={(paginaRma) => recojos.setPagina({ paginaRma })}
            onLimpiar={recojos.limpiarRma}
            returnTo={returnTo}
          />
        </div>
      )}

      <aside className="rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm">
        <p className="font-semibold text-primary">Lectura conjunta de los dos relojes</p>
        <p className="text-muted-foreground">
          El KPI 6 compara la custodia del transportista con la ventana aceptada. El KPI 7 mide días desde aprobación hasta recepción física; sus muestras y filtros son propios.
        </p>
        {lecturaMixta && (
          <p role="status" aria-label="Lectura mixta de mediana y RMA abiertas" className="mt-2 font-semibold">
            La mediana baja en los tramos comparados, pero aumentan las RMA abiertas por cohorte: es una lectura mixta y no representa una mejora global. Las abiertas corresponden a aprobaciones del período y no representan todo el backlog.
          </p>
        )}
      </aside>
    </div>
  );
}
