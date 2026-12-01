import { Link } from "react-router-dom";
import { X } from "lucide-react";

import { PaginationControls } from "@/shared/components/common/pagination-controls";
import { StatusBadge } from "@/shared/components/common/status-badge";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { parseApiError } from "@/shared/lib/api-error";
import { formatearMinutos, formatearMomento, mensajeErrorIndicador } from "../indicadores.reglas";
import { RESULTADOS_CASO, TURNOS } from "../servicio.reglas";
import type { CasosOtd, ResultadoCasoOtd } from "../types/servicio.types";

const CLASE_SELECT = "h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const TONO: Record<ResultadoCasoOtd, "success" | "warning" | "destructive" | "muted" | "info"> = {
  on_time: "success",
  late: "warning",
  open_overdue: "destructive",
  closed_undelivered: "muted",
  excluded_by_cancellation: "info",
};

interface ServicioCasosProps {
  casos: CasosOtd | undefined;
  cargando: boolean;
  ocupado: boolean;
  error: unknown;
  resultado: ResultadoCasoOtd | null;
  pagina: number;
  onResultado: (resultado: ResultadoCasoOtd | null) => void;
  onPagina: (pagina: number) => void;
  onReintentar: () => void;
  onCerrar: () => void;
}

/**
 * Detalle del OTD (botón «Ver detalle»): los casos que cuenta el indicador, la promesa más vieja primero. Cada caso
 * abre su despacho (mismos roles). El total por resultado es la cifra de la tarjeta.
 */
export function ServicioCasos({ casos, cargando, ocupado, error, resultado, pagina, onResultado, onPagina, onReintentar, onCerrar }: ServicioCasosProps) {
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm" aria-label="Casos del OTD">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Casos detrás del indicador</h2>
          <p className="text-xs text-muted-foreground">La promesa vencida más antigua primero.{casos ? ` ${casos.meta.total} casos.` : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="servicio-resultado" className="text-xs font-medium text-muted-foreground">Resultado</label>
          <select id="servicio-resultado" className={CLASE_SELECT} value={resultado ?? ""}
            onChange={(e) => onResultado((e.target.value || null) as ResultadoCasoOtd | null)}>
            <option value="">Toda la cohorte</option>
            {Object.entries(RESULTADOS_CASO).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </select>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onCerrar} aria-label="Cerrar el detalle"><X aria-hidden /></Button>
        </div>
      </div>

      {error ? (
        <ErrorAlert title="No pudimos cargar los casos" error={error}
          description={mensajeErrorIndicador(parseApiError(error), "los casos del OTD")}
          onRetry={onReintentar} isRetrying={ocupado} />
      ) : cargando || !casos ? (
        <Skeleton className="h-48 w-full" />
      ) : casos.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Sin casos con ese resultado en el período.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" aria-label="Casos del OTD">
            <thead className="bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Despacho</th>
                <th className="px-3 py-2 font-semibold">Resultado</th>
                <th className="px-3 py-2 font-semibold">Promesa medida</th>
                <th className="px-3 py-2 font-semibold">Turno</th>
                <th className="px-3 py-2 font-semibold">Zona · nivel</th>
                <th className="px-3 py-2 font-semibold">Pasado de la promesa</th>
              </tr>
            </thead>
            <tbody>
              {casos.data.map((caso) => (
                <tr key={caso.dispatchId} className="border-t align-top">
                  <td className="px-3 py-2.5">
                    <Link to={`/app/despachos/${caso.dispatchId}`} className="font-medium text-primary hover:underline">
                      {caso.trackingCode ?? `#${caso.dispatchId}`}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5"><StatusBadge tone={TONO[caso.outcome]}>{RESULTADOS_CASO[caso.outcome]}</StatusBadge></td>
                  <td className="px-3 py-2.5 text-xs">
                    {formatearMomento(caso.promise.windowStart)} – {formatearMomento(caso.promise.windowEnd)}
                    {caso.promise.promiseCount > 1 && <span className="block text-muted-foreground">{caso.promise.promiseCount} promesas dadas</span>}
                    {caso.promise.replacedAfterExpiry && <span className="block text-warning">Se cambió después de vencer: cuenta la original</span>}
                  </td>
                  <td className="px-3 py-2.5">{TURNOS[caso.shift] ?? caso.shift}</td>
                  <td className="px-3 py-2.5 text-xs">{caso.zoneName ?? "Sin zona"} · {caso.serviceLevelName ?? "Sin nivel"}</td>
                  <td className="px-3 py-2.5 tabular-nums">{formatearMinutos(caso.minutesOverdue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {casos && casos.meta.pages > 1 && (
        <PaginationControls page={pagina} totalPages={casos.meta.pages} reportedPage={casos.meta.page} onPageChange={onPagina} busy={ocupado} />
      )}
    </section>
  );
}
