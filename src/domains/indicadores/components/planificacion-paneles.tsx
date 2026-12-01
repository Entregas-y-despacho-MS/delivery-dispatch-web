import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { parseApiError } from "@/shared/lib/api-error";
import {
  detalleCausaNdPlanificacion,
  mensajeErrorPlanificacion,
  ultimoCortePlanificacion,
} from "../planificacion.reglas";
import { formatearDia, formatearEntero, formatearMomento, formatearPorcentaje, ND } from "../indicadores.reglas";
import type { ReporteCoberturaPlanificacion } from "../types/planificacion.types";
import type { OpcionIndicador } from "../types/indicadores.types";
import { TarjetaKpi } from "./tarjeta-kpi";

function Panel({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm" aria-label={titulo}>
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {subtitulo && <p className="text-xs text-muted-foreground">{subtitulo}</p>}
      </div>
      {children}
    </section>
  );
}

function Conteo({ etiqueta, valor, descripcion }: { etiqueta: string; valor: string; descripcion: string }) {
  return (
    <div className="rounded-xl border bg-background px-4 py-3">
      <dt className="text-xs font-medium text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">{valor}</dd>
      <p className="mt-1 text-xs text-muted-foreground">{descripcion}</p>
    </div>
  );
}

function DatosDelCorte({ reporte }: { reporte: ReporteCoberturaPlanificacion }) {
  const corte = ultimoCortePlanificacion(reporte.trend);
  if (!corte) {
    return (
      <aside className="rounded-xl border-l-4 border-sky-600 bg-sky-50 px-4 py-3 text-sm text-sky-950 dark:bg-sky-950/30 dark:text-sky-100">
        <p className="font-semibold">Sin snapshot en el período</p>
        <p>{detalleCausaNdPlanificacion(reporte.nd)}</p>
      </aside>
    );
  }

  return (
    <aside className="rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm" aria-label="Versión del corte">
      <p className="font-semibold">Corte confirmado</p>
      <dl className="mt-2 grid gap-x-5 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <dt className="text-xs text-muted-foreground">Hora de corte</dt>
          <dd><time dateTime={corte.cutoffAt}>{formatearMomento(corte.cutoffAt)}</time></dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Snapshot guardado</dt>
          <dd><time dateTime={corte.snapshotAt}>{formatearMomento(corte.snapshotAt)}</time></dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Versión de elegibilidad</dt>
          <dd>v{corte.eligibilityRuleVersion}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Horario configurado</dt>
          <dd>Revisión {corte.reviewEndTime} · rutas {corte.routeCutoffTime}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        {reporte.daysWithSnapshot} {reporte.daysWithSnapshot === 1 ? "corte" : "cortes"} con snapshot · cálculo {reporte.calculationVersion}
      </p>
    </aside>
  );
}

export function ResumenPlanificacion({ reporte }: { reporte: ReporteCoberturaPlanificacion }) {
  const noHaySnapshot = reporte.nd === "no_snapshot";
  const valorConteo = (valor: number) => noHaySnapshot ? ND : formatearEntero(valor);
  const frase = reporte.value === null
    ? detalleCausaNdPlanificacion(reporte.nd) ?? "No hay una tasa calculable para este período."
    : formatearEntero(reporte.covered) + " de " + formatearEntero(reporte.eligible) + " despachos elegibles tenían ruta confirmada.";

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <TarjetaKpi
          codigo="KPI 02"
          titulo="Cobertura de planificación"
          valor={formatearPorcentaje(reporte.value)}
          frase={frase}
          detalle={noHaySnapshot ? undefined : "n = " + formatearEntero(reporte.eligible) + " despachos elegibles"}
          evaluacion={reporte.evaluation}
        />
        <Panel titulo="Capacidad al corte" subtitulo="Volumen preservado en la fotografía histórica del período">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Conteo etiqueta="Elegibles" valor={valorConteo(reporte.eligible)} descripcion="Universo del denominador" />
            <Conteo etiqueta="Con ruta" valor={valorConteo(reporte.covered)} descripcion="Confirmados antes del corte" />
            <Conteo etiqueta="Sin ruta" valor={valorConteo(reporte.unrouted)} descripcion="Pendientes de asignación" />
            <Conteo etiqueta="Excluidos" valor={valorConteo(reporte.excluded)} descripcion="Fuera del denominador" />
          </dl>
          <p className="text-xs text-muted-foreground">Cobertura = despachos con ruta confirmada / despachos elegibles × 100.</p>
          <DatosDelCorte reporte={reporte} />
        </Panel>
      </div>
    </div>
  );
}

export function TendenciaPlanificacion({ reporte, cargando, error, onReintentar, reintentando }: {
  reporte: ReporteCoberturaPlanificacion | undefined;
  cargando: boolean;
  error: unknown | null;
  onReintentar: () => void;
  reintentando: boolean;
}) {
  if (error) {
    return <Panel titulo="Tendencia de cobertura" subtitulo="Cada punto conserva el snapshot de su día de ruta">
      <ErrorAlert title="No pudimos cargar la tendencia de Planificación" error={error}
        description={mensajeErrorPlanificacion(parseApiError(error), "la tendencia de Planificación")}
        onRetry={onReintentar} isRetrying={reintentando} />
    </Panel>;
  }
  if (cargando || !reporte) return <Panel titulo="Tendencia de cobertura"><Skeleton className="h-56 w-full" /></Panel>;

  const datos = reporte.trend.map((punto) => ({ fecha: punto.date, valor: punto.value }));
  const sinValores = datos.every((punto) => punto.valor === null);
  return (
    <Panel titulo="Tendencia de cobertura" subtitulo="Porcentaje agregado por día; los cortes faltantes se muestran como N/D">
      {sinValores ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {detalleCausaNdPlanificacion(reporte.nd) ?? "Sin datos de cortes en el período seleccionado."}
        </p>
      ) : (
        <figure className="h-64" aria-label="Tendencia de cobertura por día de ruta">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="fecha" tickFormatter={(value) => formatearDia(String(value))} tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} unit=" %" tick={{ fontSize: 11 }} />
              <Tooltip
                labelFormatter={(value) => "Día de ruta " + formatearDia(String(value))}
                formatter={(value) => [formatearPorcentaje(typeof value === "number" ? value : null), "Cobertura"]}
              />
              <Line type="monotone" dataKey="valor" name="Cobertura" stroke="var(--chart-1)" strokeWidth={2.5} connectNulls={false} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
          <figcaption className="sr-only">
            {datos.map((punto) => formatearDia(punto.fecha) + ": " + (punto.valor === null ? ND : formatearPorcentaje(punto.valor))).join("; ")}
          </figcaption>
        </figure>
      )}
    </Panel>
  );
}

export function CoberturaPorZona({ zonas, reportes, cargando, error, onReintentar, reintentando, mensajeSinZonas }: {
  zonas: readonly OpcionIndicador[];
  reportes: readonly (ReporteCoberturaPlanificacion | undefined)[];
  cargando: boolean;
  error: unknown | null;
  onReintentar: () => void;
  reintentando: boolean;
  mensajeSinZonas?: string;
}) {
  if (error) {
    return <Panel titulo="Cobertura por zona" subtitulo="Los valores provienen del mismo snapshot que la tarjeta">
      <ErrorAlert title="No pudimos cargar la cobertura por zona" error={error}
        description={mensajeErrorPlanificacion(parseApiError(error), "la cobertura por zona")}
        onRetry={onReintentar} isRetrying={reintentando} />
    </Panel>;
  }
  if (cargando) return <Panel titulo="Cobertura por zona"><Skeleton className="h-56 w-full" /></Panel>;
  if (zonas.length === 0) {
    return <Panel titulo="Cobertura por zona"><p className="text-sm text-muted-foreground">{mensajeSinZonas ?? "No hay zonas disponibles para desglosar."}</p></Panel>;
  }

  const filas = zonas.map((zona, index) => ({ zona, reporte: reportes[index] }))
    .sort((a, b) => (b.reporte?.unrouted ?? -1) - (a.reporte?.unrouted ?? -1));
  const sinSnapshots = filas.every(({ reporte }) => reporte?.nd === "no_snapshot");

  return (
    <Panel titulo="Cobertura por zona" subtitulo="Ordenadas por el volumen de despachos que seguían sin ruta">
      {sinSnapshots ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {detalleCausaNdPlanificacion("no_snapshot")}
        </p>
      ) : (
        <ul className="space-y-4">
          {filas.map(({ zona, reporte }) => {
            const sinSnapshot = reporte?.nd === "no_snapshot";
            const valor = reporte?.value ?? null;
            const sinRuta = sinSnapshot || !reporte ? ND : formatearEntero(reporte.unrouted);
            return (
              <li key={zona.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{zona.nombre}</span>
                  <span className="tabular-nums">{formatearPorcentaje(valor)} · {sinRuta} sin ruta</span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label={"Cobertura en " + zona.nombre}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={valor ?? undefined}
                  aria-valuetext={formatearPorcentaje(valor)}
                >
                  {valor !== null && <div className="h-full rounded-full bg-primary" style={{ width: Math.max(0, Math.min(100, valor)) + "%" }} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Los casos excluidos no se suman al denominador. N/D indica que el corte no permite calcular una tasa.</p>
    </Panel>
  );
}
