import { Link } from "react-router-dom";

import { PaginationControls } from "@/shared/components/common/pagination-controls";
import { StatusBadge } from "@/shared/components/common/status-badge";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { parseApiError } from "@/shared/lib/api-error";
import { formatearDia, formatearEntero, formatearMinutos, formatearMomento, formatearPorcentaje, mensajeErrorIndicador, ND } from "../indicadores.reglas";
import {
  CATEGORIAS_CITA,
  CATEGORIAS_RMA,
  causaNdRecojos,
  detalleAbiertas,
  etiquetaFechaBaseCitas,
  etiquetaFechaBaseRma,
  formatearDias,
  fraseCitas,
  fraseRma,
  type PuntoTendenciaRma,
  type FiltrosRecojos,
} from "../recojos.reglas";
import type { CategoriaCita, CategoriaRma, ReporteCitasRecojo, ReporteRma } from "../types/recojos.types";
import type { OpcionIndicador } from "../types/indicadores.types";
import { BarraClase } from "./barra-clase";
import { CampoIndicador, CLASE_SELECT_INDICADOR } from "./filtros-indicador";
import { TarjetaKpi } from "./tarjeta-kpi";

interface Consulta<T> {
  data: T | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isPlaceholderData: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
}

function Bloque({ titulo, subtitulo, children, acciones }: { titulo: string; subtitulo: string; children: React.ReactNode; acciones?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm" aria-label={titulo}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{titulo}</h3>
          <p className="text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}

const sinEvaluacion = (filtrado: boolean, nd: string | null) =>
  filtrado ? "Este corte por proveedor, almacén o estado no es el indicador: no se compara con la meta." : nd ?? undefined;

/* ── KPI 6: recojos dentro de cita ── */

export function SeccionCitas({ consulta, filtros, almacenes, tendencia, onFiltro, onPagina, onLimpiar, returnTo }: {
  consulta: Consulta<ReporteCitasRecojo>;
  filtros: FiltrosRecojos;
  almacenes: OpcionIndicador[];
  tendencia: (number | null)[];
  onFiltro: (cambios: Partial<FiltrosRecojos>) => void;
  onPagina: (pagina: number) => void;
  onLimpiar: () => void;
  returnTo: string;
}) {
  const datos = consulta.data;
  const enTasa = (Object.keys(CATEGORIAS_CITA) as CategoriaCita[]).filter((c) => CATEGORIAS_CITA[c].enTasa);
  const fuera = (Object.keys(CATEGORIAS_CITA) as CategoriaCita[]).filter((c) => !CATEGORIAS_CITA[c].enTasa);
  const valor = !datos ? ND : formatearPorcentaje(datos.value);
  return (
    <div className="space-y-4" aria-label="Recojos a proveedor">
      <div className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-3" role="group" aria-label="Filtros de recojos">
        <CampoIndicador id="citas-proveedor" etiqueta="Proveedor (ID de Compras)">
          <Input id="citas-proveedor" maxLength={64} placeholder="Ej.: SUP-001" value={filtros.proveedor} onChange={(e) => onFiltro({ proveedor: e.target.value })} />
        </CampoIndicador>
        <CampoIndicador id="citas-almacen" etiqueta="Almacén destino">
          <select id="citas-almacen" className={CLASE_SELECT_INDICADOR} value={filtros.almacenCita ?? ""}
            onChange={(e) => onFiltro({ almacenCita: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Todos</option>
            {almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </CampoIndicador>
        <div className="flex items-end">
          {(filtros.proveedor.trim() || filtros.almacenCita) && <Button type="button" variant="ghost" size="sm" onClick={onLimpiar}>Quitar filtros de recojos</Button>}
        </div>
      </div>

      {consulta.isError ? (
        <ErrorAlert title="No pudimos cargar los recojos" error={consulta.error}
          description={mensajeErrorIndicador(parseApiError(consulta.error), "los recojos a proveedor")}
          onRetry={() => consulta.refetch()} isRetrying={consulta.isFetching} />
      ) : (
        <div className={consulta.isPlaceholderData ? "space-y-4 opacity-60" : "space-y-4"} aria-busy={consulta.isFetching}>
          <TarjetaKpi
            codigo="KPI 06"
            titulo="Recojos dentro de cita"
            valor={valor}
            cargando={consulta.isLoading}
            evaluacion={datos?.evaluation ?? null}
            sinEvaluacion={datos ? sinEvaluacion(datos.filtered, causaNdRecojos(datos.unavailableReason)) : undefined}
            frase={datos && datos.value !== null ? fraseCitas(datos.numerator, datos.denominator) : undefined}
            detalle={datos ? `${etiquetaFechaBaseCitas(datos.dateBasis)} Muestra n = ${formatearEntero(datos.n)} citas vencidas elegibles · Los pendientes vencidos cuentan como falla.` : undefined}
            tendencia={tendencia}
            tendenciaLabel={`Tendencia del porcentaje de citas cumplidas, de más antiguo a más reciente: ${tendencia.map((valor) => valor === null ? "sin datos" : formatearPorcentaje(valor)).join(", ")}.`}
            accion={datos && (datos.evaluation?.status === "critical" || datos.evaluation?.status === "warning") ? "Ajustar agenda y ruta de recojos" : null}
          />
          <Bloque titulo="Recojos · resultado de la cita" subtitulo={datos ? `${formatearEntero(datos.denominator)} citas vencidas, sin mezclar las futuras` : "Citas vencidas, sin mezclar las futuras"}>
            {consulta.isLoading || !datos ? <Skeleton className="h-40 w-full" /> : (
              <div className="space-y-4">
                {enTasa.map((c) => (
                  <BarraClase key={c} etiqueta={CATEGORIAS_CITA[c].etiqueta} cantidad={datos.counts[c] ?? 0} total={Math.max(datos.denominator, 1)} color={CATEGORIAS_CITA[c].color} />
                ))}
                <dl className="grid grid-cols-3 gap-2 border-t pt-3 text-xs text-muted-foreground">
                  {fuera.map((c) => (
                    <div key={c}><dt>{CATEGORIAS_CITA[c].etiqueta}</dt><dd className="font-semibold tabular-nums text-foreground">{datos.counts[c] ?? 0}</dd></div>
                  ))}
                </dl>
              </div>
            )}
          </Bloque>
          <Bloque
            titulo="Citas del período"
            subtitulo="Primero los incumplimientos"
            acciones={(
              <select aria-label="Categoría de la cita" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={filtros.categoriaCita ?? ""}
                onChange={(e) => onFiltro({ categoriaCita: (e.target.value || null) as CategoriaCita | null })}>
                <option value="">Todas las categorías</option>
                {Object.entries(CATEGORIAS_CITA).map(([valor, { etiqueta }]) => <option key={valor} value={valor}>{etiqueta}</option>)}
              </select>
            )}
          >
            {consulta.isLoading || !datos ? <Skeleton className="h-32 w-full" /> : datos.data.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Sin citas con esos filtros.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" aria-label="Citas de recojo">
                  <thead className="bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">Recojo</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Proveedor · OC</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Resultado</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Ventana aceptada</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Atraso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.data.map((cita) => (
                      <tr key={cita.dispatchId} className="border-t align-top">
                        <td className="px-3 py-2.5"><Link to={`/app/despachos/${cita.dispatchId}?returnTo=${encodeURIComponent(returnTo)}`} aria-label={`Abrir el despacho ${cita.dispatchId} del recojo`} className="rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">#{cita.dispatchId}</Link></td>
                        <td className="px-3 py-2.5">{cita.supplierName ?? cita.supplierId ?? "Proveedor sin registrar"}<span className="block font-mono text-xs text-muted-foreground">{cita.purchaseOrderRef ?? "—"}</span></td>
                        <td className="px-3 py-2.5"><StatusBadge tone={cita.category === "onTime" ? "success" : CATEGORIAS_CITA[cita.category]?.enTasa ? "destructive" : "muted"}>{CATEGORIAS_CITA[cita.category]?.etiqueta ?? cita.category}</StatusBadge></td>
                        <td className="px-3 py-2.5 text-xs">
                          {formatearMomento(cita.windowStart)} – {formatearMomento(cita.windowEnd)}
                          {cita.replacedAfterExpiry && <span className="block text-warning">Se cambió después de vencer: cuenta la aceptada</span>}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">{formatearMinutos(cita.delayMinutes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {datos && datos.meta.pages > 1 && <PaginationControls page={filtros.paginaCita} totalPages={datos.meta.pages} reportedPage={datos.meta.page} onPageChange={onPagina} busy={consulta.isFetching} />}
          </Bloque>
        </div>
      )}
    </div>
  );
}

/* ── KPI 7: ciclo físico de RMA ── */

const ETAPAS: Record<string, string> = {
  pickup_scheduled: "Recojo programado",
  picked_up_in_transit: "En tránsito",
  delivered: "En almacén",
  not_delivered: "Sin recojo",
  incident: "Con incidencia",
  cancelled: "Cancelado",
};

export function SeccionRma({ consulta, filtros, almacenes, tendencia, onFiltro, onPagina, onLimpiar, returnTo }: {
  consulta: Consulta<ReporteRma>;
  filtros: FiltrosRecojos;
  almacenes: OpcionIndicador[];
  tendencia: PuntoTendenciaRma[];
  onFiltro: (cambios: Partial<FiltrosRecojos>) => void;
  onPagina: (pagina: number) => void;
  onLimpiar: () => void;
  returnTo: string;
}) {
  const datos = consulta.data;
  const grupos = datos ? [
    { clave: "open" as const, etiqueta: "Abiertas", resumen: datos.open },
    { clave: "failed" as const, etiqueta: "Recojo fallido", resumen: datos.failed },
    { clave: "cancelled" as const, etiqueta: "Canceladas", resumen: datos.cancelled },
  ] : [];
  return (
    <div className="space-y-4" aria-label="Devoluciones RMA">
      <div className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-3" role="group" aria-label="Filtros de RMA">
        <CampoIndicador id="rma-almacen" etiqueta="Almacén de la devolución">
          <select id="rma-almacen" className={CLASE_SELECT_INDICADOR} value={filtros.almacenRma ?? ""}
            onChange={(e) => onFiltro({ almacenRma: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Todos</option>
            {almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </CampoIndicador>
        <div className="flex items-end sm:col-span-2">
          {filtros.almacenRma && <Button type="button" variant="ghost" size="sm" onClick={onLimpiar}>Quitar filtros de RMA</Button>}
        </div>
      </div>

      {consulta.isError ? (
        <ErrorAlert title="No pudimos cargar las devoluciones" error={consulta.error}
          description={mensajeErrorIndicador(parseApiError(consulta.error), "las devoluciones RMA")}
          onRetry={() => consulta.refetch()} isRetrying={consulta.isFetching} />
      ) : (
        <div className={consulta.isPlaceholderData ? "space-y-4 opacity-60" : "space-y-4"} aria-busy={consulta.isFetching}>
          <TarjetaKpi
            codigo="KPI 07"
            formatoMeta={formatearDias}
            titulo="Ciclo físico de RMA"
            valor={datos ? formatearDias(datos.value) : ND}
            cargando={consulta.isLoading}
            evaluacion={datos?.evaluation ?? null}
            sinEvaluacion={datos ? sinEvaluacion(datos.filtered, causaNdRecojos(datos.unavailableReason)) : undefined}
            frase={datos && datos.value !== null ? fraseRma(datos.n) : undefined}
            detalle={datos ? `${etiquetaFechaBaseRma(datos.dateBasis)} Muestra de la mediana: n = ${formatearEntero(datos.n)} RMA recibidas con reloj · ${detalleAbiertas(datos.open)}` : undefined}
            tendencia={tendencia.map(({ mediana }) => mediana)}
            tendenciaLabel={`Tendencia de la mediana en días de RMA recibidas, de más antiguo a más reciente: ${tendencia.map(({ mediana }) => mediana === null ? "sin datos" : formatearDias(mediana)).join(", ")}.`}
            accion={datos && (datos.evaluation?.status === "critical" || datos.evaluation?.status === "warning") ? "Desbloquear retornos abiertos" : null}
          />
          <Bloque titulo="RMA · el trabajo que falta" subtitulo={datos
            ? `Abiertas, fallidas y canceladas de la cohorte aprobada en el período; no son el backlog total. Antigüedad al corte ${formatearMomento(datos.asOf)}.`
            : "Abiertas, fallidas y canceladas de la cohorte aprobada en el período; no son el backlog total."}>
            {consulta.isLoading || !datos ? <Skeleton className="h-28 w-full" /> : (
              <div className="space-y-4">
                <dl className="grid gap-3 sm:grid-cols-3">
                  {grupos.map(({ clave, etiqueta, resumen }) => (
                    <div key={clave} className="rounded-lg border p-3">
                      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
                      <dd className="text-2xl font-bold tabular-nums">{resumen.count}</dd>
                      <dd className="text-[11px] text-muted-foreground">
                        {resumen.medianAgeDays === null ? "Sin edad medible" : `Mediana ${formatearDias(resumen.medianAgeDays)} · máx. ${formatearDias(resumen.oldestAgeDays)}`}
                      </dd>
                    </div>
                  ))}
                </dl>
                {(datos.receivedWithoutApprovalCount > 0 || datos.inconsistentDatesCount > 0 || datos.withoutCrmCorrelationCount > 0) && (
                  <p className="text-xs text-muted-foreground">
                    Fuera de la mediana: {datos.receivedWithoutApprovalCount} recibidas sin aprobación y {datos.inconsistentDatesCount} con fechas inconsistentes.
                    {datos.withoutCrmCorrelationCount > 0 && ` ${datos.withoutCrmCorrelationCount} sin caso CRM (se miden igual).`}
                  </p>
                )}
              </div>
            )}
          </Bloque>
          <Bloque
            titulo="Devoluciones del período"
            subtitulo="Primero las que necesitan acción"
            acciones={(
              <select aria-label="Categoría de la devolución" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={filtros.categoriaRma ?? ""}
                onChange={(e) => onFiltro({ categoriaRma: (e.target.value || null) as CategoriaRma | null })}>
                <option value="">Todas las categorías</option>
                {Object.entries(CATEGORIAS_RMA).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
              </select>
            )}
          >
            {consulta.isLoading || !datos ? <Skeleton className="h-32 w-full" /> : datos.data.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Sin devoluciones con esos filtros.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" aria-label="Devoluciones RMA">
                  <thead className="bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">RMA</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Aprobado</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Estado</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Etapa del recojo</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Días</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.data.map((r) => {
                      const vieja = r.category === "open" && r.days !== null && r.days > 5;
                      return (
                        <tr key={r.rmaId} className="border-t">
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold">
                            {r.pickupDispatchId ? <Link to={`/app/despachos/${r.pickupDispatchId}?returnTo=${encodeURIComponent(returnTo)}`} aria-label={`Abrir el despacho ${r.pickupDispatchId} de la devolución ${r.rmaId}`} className="rounded-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{r.rmaId}</Link> : r.rmaId}
                          </td>
                          <td className="px-3 py-2.5 text-xs">{r.approvedAt ? formatearDia(r.approvedAt.slice(0, 10)) : "Sin aprobación"}</td>
                          <td className="px-3 py-2.5">{CATEGORIAS_RMA[r.category] ?? r.category}</td>
                          <td className="px-3 py-2.5 text-xs">{r.pickupStatus ? ETAPAS[r.pickupStatus] ?? r.pickupStatus : "Sin recojo"}</td>
                          <td className={vieja ? "px-3 py-2.5 font-semibold tabular-nums text-destructive" : "px-3 py-2.5 tabular-nums"}>{formatearDias(r.days)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {datos && datos.meta.pages > 1 && <PaginationControls page={filtros.paginaRma} totalPages={datos.meta.pages} reportedPage={datos.meta.page} onPageChange={onPagina} busy={consulta.isFetching} />}
          </Bloque>
        </div>
      )}
    </div>
  );
}
