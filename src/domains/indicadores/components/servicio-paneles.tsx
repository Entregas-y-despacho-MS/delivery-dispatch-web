import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { parseApiError } from "@/shared/lib/api-error";
import { formatearDia, formatearEntero, formatearPorcentaje, mensajeErrorIndicador, ND } from "../indicadores.reglas";
import { causaNdOtd, CLASES_OTD, fueraDePlazo, ordenarZonasPrioritarias } from "../servicio.reglas";
import type { ClasesOtd, DesgloseOtd, GranularidadOtd, ResultadoCasoOtd, TendenciaOtd } from "../types/servicio.types";
import { BarraClase } from "./barra-clase";

function Panel({ titulo, subtitulo, children, acciones }: { titulo: string; subtitulo: string; children: React.ReactNode; acciones?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm" aria-label={titulo}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <p className="text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}

const etiquetaPeriodo = (periodo: string, granularidad: GranularidadOtd) =>
  granularidad === "week" ? `Sem. ${formatearDia(periodo)}` : formatearDia(periodo);

/**
 * Tendencia del OTD por período de la promesa (ST-383.3). Los períodos N/D quedan como huecos, no como ceros.
 * La línea de meta aparece solo si hay una regla aprobada.
 */
export function TendenciaServicio({ tendencia, meta, cargando, error, onReintentar, reintentando }: {
  tendencia: TendenciaOtd | undefined;
  meta: number | null;
  cargando: boolean;
  error: unknown | null;
  onReintentar: () => void;
  reintentando: boolean;
}) {
  const subtitulo = `Cohortes por fecha prometida${meta !== null ? ` · meta aprobada ${formatearPorcentaje(meta)}` : " · sin meta aprobada"}`;
  if (error) {
    return <Panel titulo="Tendencia de entregas puntuales" subtitulo={subtitulo}>
      <ErrorAlert title="No pudimos cargar la tendencia del OTD" error={error}
        description={mensajeErrorIndicador(parseApiError(error), "la tendencia del OTD")}
        onRetry={onReintentar} isRetrying={reintentando} />
    </Panel>;
  }
  if (cargando || !tendencia) {
    return <Panel titulo="Tendencia de entregas puntuales" subtitulo={subtitulo}><Skeleton className="h-48 w-full" /></Panel>;
  }
  const datos = tendencia.points.map((p) => ({
    periodo: etiquetaPeriodo(p.period, tendencia.granularity),
    valor: p.percentage,
    detalle: p.nd ? causaNdOtd(p.nd.reason) : `${p.onTime} de ${p.denominator}`,
  }));
  const todosNd = datos.every((d) => d.valor === null);
  return (
    <Panel titulo="Tendencia de entregas puntuales" subtitulo={subtitulo}>
      {todosNd ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{causaNdOtd(tendencia.nd?.reason) ?? "Sin datos en el período."}</p>
      ) : (
        <figure className="h-48" aria-label={`Tendencia del OTD por ${tendencia.granularity === "week" ? "semana" : "día"}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="periodo" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} unit=" %" tick={{ fontSize: 11 }} />
              <Tooltip formatter={(valor) => formatearPorcentaje(typeof valor === "number" ? valor : null)} />
              {meta !== null && <ReferenceLine y={meta} stroke="#d97706" strokeDasharray="6 4" label={{ value: `Meta ${meta} %`, position: "insideTopRight", fontSize: 11, fill: "#b45309" }} />}
              <Area type="monotone" dataKey="valor" name="OTD" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.12} strokeWidth={2.5} connectNulls={false} dot={{ r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
          <figcaption className="sr-only">
            {datos.map((d) => `${d.periodo}: ${d.valor === null ? ND : formatearPorcentaje(d.valor)}`).join("; ")}
          </figcaption>
        </figure>
      )}
    </Panel>
  );
}

/** Los casos que no se cumplieron, por clase. Los abiertos vencidos siguen dentro de la tasa (cuentan como falla). */
export function FueraDePlazo({ clases, cargando, onVerCasos }: {
  clases: ClasesOtd | null;
  cargando: boolean;
  onVerCasos: (resultado: ResultadoCasoOtd) => void;
}) {
  const total = clases ? fueraDePlazo(clases) : 0;
  const titulo = clases ? `Los ${formatearEntero(total)} casos fuera de plazo` : "Casos fuera de plazo";
  if (cargando) return <Panel titulo={titulo} subtitulo="Abiertos vencidos permanecen dentro de la tasa"><Skeleton className="h-40 w-full" /></Panel>;
  const resultados: Record<string, ResultadoCasoOtd> = { late: "late", openOverdue: "open_overdue", closedUndelivered: "closed_undelivered" };
  return (
    <Panel titulo={titulo} subtitulo="Abiertos vencidos permanecen dentro de la tasa">
      {!clases ? (
        <p className="text-sm text-muted-foreground">Sin datos en el período.</p>
      ) : total === 0 ? (
        <p className="text-sm text-muted-foreground">Todas las promesas vencidas del período se cumplieron.</p>
      ) : (
        <div className="space-y-5">
          {CLASES_OTD.filter((c) => c.clave !== "onTime").map(({ clave, etiqueta, color }) => (
            <div key={clave} className="space-y-1">
              <BarraClase etiqueta={etiqueta} cantidad={clases[clave]} total={total} color={color} />
              {clases[clave] > 0 && (
                <Button type="button" variant="link" size="sm" className="h-auto px-0 text-xs" onClick={() => onVerCasos(resultados[clave])}>
                  Ver {etiqueta.toLowerCase()}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** Zonas ordenadas por volumen y riesgo, no solo por porcentaje (ST-383.3). */
export function ZonasPrioritarias({ desglose, meta, cargando, error, onReintentar, reintentando, onElegirZona }: {
  desglose: DesgloseOtd | undefined;
  meta: number | null;
  cargando: boolean;
  error: unknown | null;
  onReintentar: () => void;
  reintentando: boolean;
  onElegirZona: (zona: number) => void;
}) {
  const subtitulo = "Ordenadas por casos fuera de plazo y volumen, no solo por porcentaje";
  if (error) {
    return <Panel titulo="Zonas prioritarias" subtitulo={subtitulo}>
      <ErrorAlert title="No pudimos cargar el desglose por zona" error={error}
        description={mensajeErrorIndicador(parseApiError(error), "el desglose por zona")}
        onRetry={onReintentar} isRetrying={reintentando} />
    </Panel>;
  }
  if (cargando || !desglose) return <Panel titulo="Zonas prioritarias" subtitulo={subtitulo}><Skeleton className="h-40 w-full" /></Panel>;
  const filas = ordenarZonasPrioritarias(desglose.rows);
  return (
    <Panel titulo="Zonas prioritarias" subtitulo={subtitulo}>
      {filas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin datos en el período.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" aria-label="OTD por zona">
            <thead className="bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Zona</th>
                <th className="px-3 py-2 font-semibold">Promesas</th>
                <th className="px-3 py-2 font-semibold">OTD</th>
                <th className="px-3 py-2 font-semibold">Fuera de plazo</th>
                <th className="px-3 py-2 font-semibold">Vencidos abiertos</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => {
                const bajo = meta !== null && fila.percentage !== null && fila.percentage < meta;
                return (
                  <tr key={fila.key ?? "sin-zona"} className="border-t">
                    <td className="px-3 py-2.5 font-medium">
                      {fila.key ? (
                        <button type="button" className="text-left hover:underline" onClick={() => onElegirZona(Number(fila.key))}>{fila.label ?? `Zona #${fila.key}`}</button>
                      ) : "Sin zona"}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{formatearEntero(fila.denominator)}</td>
                    <td className={bajo ? "px-3 py-2.5 font-semibold tabular-nums text-destructive" : "px-3 py-2.5 tabular-nums"} title={fila.nd ? causaNdOtd(fila.nd.reason) ?? undefined : undefined}>
                      {formatearPorcentaje(fila.percentage)}{bajo && <span className="sr-only"> (bajo la meta)</span>}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{formatearEntero(fueraDePlazo(fila))}</td>
                    <td className="px-3 py-2.5 tabular-nums">{formatearEntero(fila.openOverdue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/** «Cómo leer el resultado»: las cuatro clases suman el denominador. */
export function LecturaServicio({ clases, denominador, excluidas }: { clases: ClasesOtd; denominador: number; excluidas: number }) {
  return (
    <aside className="rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm">
      <p className="font-semibold text-primary">Cómo leer el resultado</p>
      <p className="text-muted-foreground">
        {`${clases.onTime} a tiempo + ${clases.late} tardías + ${clases.openOverdue} abiertas vencidas + ${clases.closedUndelivered} cerradas sin entrega = ${denominador} promesas vencidas.`}
        {excluidas > 0 && ` ${excluidas} cancelaciones antes de vencer quedan fuera de la tasa.`}
      </p>
    </aside>
  );
}
