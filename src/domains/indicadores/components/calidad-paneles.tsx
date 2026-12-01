import { ArrowDownUp } from "lucide-react";
import { Link } from "react-router-dom";

import { PaginationControls } from "@/shared/components/common/pagination-controls";
import { StatusBadge } from "@/shared/components/common/status-badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { etiquetaMotivoIncidencia } from "../calidad.etiquetas";
import { CAUSAS, GRAVEDADES } from "../calidad.reglas";
import { formatearMomento } from "../indicadores.reglas";
import type { CausaIncidencia, GravedadIncidencia, ReporteCalidadEjecucion } from "../types/calidad.types";
import { BarraClase } from "./barra-clase";

function Panel({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm" aria-label={titulo}>
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        <p className="text-xs text-muted-foreground">{subtitulo}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * «¿Qué originó los problemas?» (ST-385.3): eventos por causa y por gravedad, con leyenda. Un despacho puede caer en
 * varias causas: estas barras describen eventos y no se suman como despachos.
 */
export function CausasCalidad({ resumen, cargando, onElegirCausa }: {
  resumen: ReporteCalidadEjecucion["summary"] | undefined;
  cargando: boolean;
  onElegirCausa: (causa: CausaIncidencia) => void;
}) {
  const subtitulo = "Eventos por motivo · un despacho podría tener varios";
  if (cargando || !resumen) return <Panel titulo="¿Qué originó los problemas?" subtitulo={subtitulo}><Skeleton className="h-40 w-full" /></Panel>;
  const totalEventos = resumen.eventCount;
  return (
    <Panel titulo="¿Qué originó los problemas?" subtitulo={subtitulo}>
      {totalEventos === 0 ? (
        <p className="text-sm text-muted-foreground">Sin incidencias en el período.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="space-y-3" role="group" aria-label="Eventos por causa">
            {resumen.byCause.map((c) => (
              <div key={c.key}>
                <BarraClase etiqueta={CAUSAS[c.key]?.etiqueta ?? c.key} cantidad={c.eventCount} total={totalEventos} color={CAUSAS[c.key]?.color ?? "#8a94a6"} ariaValueText={`${c.eventCount} ${c.eventCount === 1 ? "evento" : "eventos"}`} />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>{c.dispatchCount} despachos</span>
                  {c.eventCount > 0 && <button type="button" className="hover:underline" onClick={() => onElegirCausa(c.key)}>Ver casos</button>}
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-3" role="group" aria-label="Eventos por gravedad">
            {resumen.bySeverity.map((g) => (
              <BarraClase key={g.key} etiqueta={`Gravedad ${GRAVEDADES[g.key]?.etiqueta.toLowerCase() ?? g.key}`} cantidad={g.eventCount} total={totalEventos} color={GRAVEDADES[g.key]?.color ?? "#8a94a6"} ariaValueText={`${g.eventCount} ${g.eventCount === 1 ? "evento" : "eventos"}`} />
            ))}
            <dl className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
              <div className="flex justify-between"><dt>Consumieron un intento</dt><dd className="tabular-nums">{resumen.countingAsAttempt.eventCount}</dd></div>
              <div className="flex justify-between"><dt>No consumieron intento</dt><dd className="tabular-nums">{resumen.notCountingAsAttempt.eventCount}</dd></div>
              {resumen.confirmedByVehicleFailureEventCount > 0 && (
                <div className="flex justify-between"><dt>Confirmadas por avería</dt><dd className="tabular-nums">{resumen.confirmedByVehicleFailureEventCount}</dd></div>
              )}
              {resumen.reconstructedEventCount > 0 && (
                <div className="flex justify-between"><dt>Reconstruidas del historial</dt><dd className="tabular-nums">{resumen.reconstructedEventCount}</dd></div>
              )}
            </dl>
          </div>
        </div>
      )}
    </Panel>
  );
}

const TONO_GRAVEDAD: Record<GravedadIncidencia, "destructive" | "warning"> = { high: "destructive", low: "warning" };

/** Incidencias del período (eventos), cada una abre su despacho. Sin datos del cliente ni evidencia. */
export function EventosCalidad({ eventos, cargando, ocupado, pagina, orden, onPagina, onOrden, returnTo }: {
  eventos: ReporteCalidadEjecucion["events"] | undefined;
  cargando: boolean;
  ocupado: boolean;
  pagina: number;
  orden: "asc" | "desc";
  onPagina: (pagina: number) => void;
  onOrden: (orden: "asc" | "desc") => void;
  returnTo: string;
}) {
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm" aria-label="Incidencias que requieren respuesta">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Incidencias que requieren respuesta</h2>
          <p className="text-xs text-muted-foreground">Abrir el caso enlaza la causa con el despacho.{eventos ? ` ${eventos.meta.total} eventos.` : ""}</p>
        </div>
        <Button type="button" variant="outline" size="sm" aria-controls="tabla-eventos-calidad"
          aria-label={orden === "desc" ? "Ordenar por momento: más antiguas primero" : "Ordenar por momento: más recientes primero"}
          onClick={() => onOrden(orden === "desc" ? "asc" : "desc")}>
          <ArrowDownUp aria-hidden /> {orden === "desc" ? "Más recientes primero" : "Más antiguas primero"}
        </Button>
      </div>
      {cargando || !eventos ? (
        <Skeleton className="h-40 w-full" />
      ) : eventos.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Sin incidencias con esos filtros.</p>
      ) : (
        <div className="overflow-x-auto">
          <table id="tabla-eventos-calidad" className="w-full text-sm" aria-label="Eventos de incidencia">
            <thead className="bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Despacho</th>
                <th scope="col" aria-sort={orden === "desc" ? "descending" : "ascending"} className="px-3 py-2 font-semibold">Momento</th>
                <th scope="col" className="px-3 py-2 font-semibold">Causa</th>
                <th scope="col" className="px-3 py-2 font-semibold">Motivo</th>
                <th scope="col" className="px-3 py-2 font-semibold">Gravedad</th>
                <th scope="col" className="px-3 py-2 font-semibold">Intento</th>
              </tr>
            </thead>
            <tbody>
              {eventos.data.map((e) => (
                <tr key={e.dispatchIncidentId} className="border-t">
                  <td className="px-3 py-2.5"><Link to={`/app/despachos/${e.dispatchId}?returnTo=${encodeURIComponent(returnTo)}`} className="font-medium text-primary hover:underline">#{e.dispatchId}</Link></td>
                  <td className="px-3 py-2.5 text-xs tabular-nums">{formatearMomento(e.occurredAt)}</td>
                  <td className="px-3 py-2.5">
                    {CAUSAS[e.causalClass]?.etiqueta ?? e.causalClass}
                    {e.reconstructed && <span className="block text-[11px] text-muted-foreground">Reconstruida</span>}
                  </td>
                  <td className="px-3 py-2.5 text-xs">{etiquetaMotivoIncidencia(e.reasonCode)}</td>
                  <td className="px-3 py-2.5"><StatusBadge tone={TONO_GRAVEDAD[e.severity] ?? "muted"}>{GRAVEDADES[e.severity]?.etiqueta ?? e.severity}</StatusBadge></td>
                  <td className="px-3 py-2.5 text-xs">{e.countsAsAttempt ? "Intento fallido" : "No consume intento"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {eventos && eventos.meta.pages > 1 && (
        <PaginationControls page={pagina} totalPages={eventos.meta.pages} reportedPage={eventos.meta.page} onPageChange={onPagina} busy={ocupado} />
      )}
    </section>
  );
}
