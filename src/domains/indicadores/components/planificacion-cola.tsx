import { useMemo } from "react";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { portalHref } from "@/config/portal-routes";
import { parseApiError } from "@/shared/lib/api-error";
import { formatearDia, formatearEntero } from "../indicadores.reglas";
import { formatearVentanaPlanificacion, nombreBloqueoPlanificacion } from "../planificacion.reglas";
import type { CasoColaPlanificacion, CasosColaPlanificacion } from "../types/planificacion.types";
import type { OpcionIndicador } from "../types/indicadores.types";

function Panel({ children, subtitulo }: { children: React.ReactNode; subtitulo: string }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm" aria-labelledby="planificacion-cola-titulo">
      <div>
        <h2 id="planificacion-cola-titulo" className="text-lg font-semibold">Cola que necesita acción</h2>
        <p className="text-xs text-muted-foreground">{subtitulo}</p>
      </div>
      {children}
    </section>
  );
}

function zonaDe(caso: CasoColaPlanificacion, zonas: Map<number, string>): string {
  if (caso.zoneId === null) return "Sin zona";
  return zonas.get(caso.zoneId) ?? "Zona #" + caso.zoneId;
}

function detalleDespacho(dispatchId: number, returnTo: string): string {
  const base = portalHref("despachoDetalle").replace(":id", String(dispatchId));
  return base + "?returnTo=" + encodeURIComponent(returnTo);
}

export function PlanificacionCola({ casos, zonas, cargando, ocupado, error, pagina, totalSinRuta, sinSnapshot, onPagina, onReintentar }: {
  casos: CasosColaPlanificacion | undefined;
  zonas: readonly OpcionIndicador[];
  cargando: boolean;
  ocupado: boolean;
  error: unknown | null;
  pagina: number;
  totalSinRuta: number | null;
  sinSnapshot: boolean;
  onPagina: (pagina: number) => void;
  onReintentar: () => void;
}) {
  const location = useLocation();
  const returnTo = location.pathname + location.search;
  const nombresZona = useMemo(() => new Map(zonas.map((zona) => [zona.id, zona.nombre])), [zonas]);
  const totalPaginas = casos?.meta.pages ?? 0;

  if (error) {
    return <Panel subtitulo="La cola conserva el estado congelado de cada corte.">
      <ErrorAlert title="No pudimos cargar los despachos sin ruta" error={error}
        description={parseApiError(error).status === 403 ? "Tu rol no tiene acceso a esta cola." : "Revisa tu conexión e intenta nuevamente."}
        onRetry={onReintentar} isRetrying={ocupado} />
    </Panel>;
  }
  if (cargando || !casos) return <Panel subtitulo="Ordenada por inicio de ventana y prioridad del bloqueo."><Skeleton className="h-64 w-full" /></Panel>;

  return (
    <Panel subtitulo="Ordenada por inicio de ventana y prioridad del bloqueo en el snapshot.">
      {casos.data.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {pagina > 1
            ? "No hay casos en esta página. Vuelve a la página anterior."
            : sinSnapshot
              ? "No hay un snapshot de confirmación para revisar en este período."
              : totalSinRuta === 0
              ? "No hay despachos elegibles sin ruta para los filtros seleccionados."
              : "No encontramos despachos sin ruta en el corte seleccionado."}
        </p>
      ) : (
        <>
          <div className={ocupado ? "overflow-x-auto opacity-60 transition-opacity" : "overflow-x-auto"} aria-busy={ocupado}>
            <table className="w-full min-w-[760px] text-sm" aria-label="Despachos sin ruta confirmada">
              <thead className="bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">Día de ruta</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Despacho</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Zona</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Inicio de ventana</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Bloqueo al corte</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Siguiente paso</th>
                </tr>
              </thead>
              <tbody>
                {casos.data.map((caso) => (
                  <tr key={caso.cutoffId + "-" + caso.dispatchId} className="border-t">
                    <td className="whitespace-nowrap px-3 py-3">{formatearDia(caso.date)}</td>
                    <td className="px-3 py-3 font-medium">#{formatearEntero(caso.dispatchId)}</td>
                    <td className="px-3 py-3">{zonaDe(caso, nombresZona)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{formatearVentanaPlanificacion(caso.windowStart)}</td>
                    <td className="px-3 py-3">{nombreBloqueoPlanificacion(caso.block?.detail ?? null, caso.block?.code ?? null)}</td>
                    <td className="px-3 py-3">
                      <Link
                        to={detalleDespacho(caso.dispatchId, returnTo)}
                        className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
                        aria-label={"Abrir despacho #" + formatearEntero(caso.dispatchId)}
                      >
                        Abrir despacho <ExternalLink className="size-3.5" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <p className="text-xs text-muted-foreground">
              {casos.meta.total === 0 ? "Sin casos" : formatearEntero(casos.meta.total) + " despachos pendientes"}
              {totalPaginas > 0 && " · Página " + pagina + " de " + totalPaginas}
            </p>
            <nav className="flex items-center gap-2" aria-label="Paginación de la cola sin ruta">
              <Button type="button" variant="outline" size="sm" onClick={() => onPagina(pagina - 1)} disabled={pagina <= 1 || ocupado}>
                <ArrowLeft aria-hidden /> Anterior
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => onPagina(pagina + 1)} disabled={pagina >= totalPaginas || ocupado}>
                Siguiente <ArrowRight aria-hidden />
              </Button>
            </nav>
          </div>
        </>
      )}
    </Panel>
  );
}
