import type { EvaluacionKpi } from "./kpi.types";

/*
 * Dashboard Calidad (ST-385.3) sobre GET /reports/execution-incidents (ST-385.2): despachos únicos con al menos una
 * incidencia válida durante la ejecución / despachos únicos que empezaron su ejecución en la cohorte × 100.
 */

export type CausaIncidencia = "customer" | "dispatch" | "vehicle" | "product" | "other";
export type GravedadIncidencia = "low" | "high";

export interface ConteoIncidencias {
  eventCount: number;
  dispatchCount: number;
}

export interface KpiCalidadEjecucion {
  code: string;
  formula: string;
  unit: string;
  numerator: number | null;
  denominator: number | null;
  n: number;
  /** null con `available: true` es «Sin datos». */
  value: number | null;
  available: boolean;
  /** `empty_cohort` o `execution_start_not_recorded` cuando es N/D. */
  reason: string | null;
  dateBasis: string;
}

export interface EventoIncidencia {
  dispatchIncidentId: string;
  dispatchId: number;
  occurredAt: string;
  executionStartedAt: string;
  reasonCode: string;
  causalClass: CausaIncidencia;
  confirmedByVehicleFailure: boolean;
  severity: GravedadIncidencia;
  countsAsAttempt: boolean;
  reconstructed: boolean;
}

export interface ReporteCalidadEjecucion {
  period: { from: string; to: string; timeZone: string };
  filters: { zoneId: number | null; causalClass: CausaIncidencia | null; severity: GravedadIncidencia | null; countsAsAttempt: boolean | null };
  kpi: KpiCalidadEjecucion;
  /** null cuando un filtro recorta el numerador: un corte no se compara con la meta. */
  evaluation: EvaluacionKpi | null;
  summary: {
    startedDispatchCount: number;
    affectedDispatchCount: number;
    eventCount: number;
    byCause: (ConteoIncidencias & { key: CausaIncidencia })[];
    bySeverity: (ConteoIncidencias & { key: GravedadIncidencia })[];
    countingAsAttempt: ConteoIncidencias;
    notCountingAsAttempt: ConteoIncidencias;
    reconstructedEventCount: number;
    confirmedByVehicleFailureEventCount: number;
    unattributedEventCount: number;
    withoutStartEventCount?: number;
  };
  events: { data: EventoIncidencia[]; meta: { page: number; limit: number; pages: number; total: number } };
  sources: string[];
}

export type ParamsCalidadEjecucion = {
  from: string;
  to: string;
  page: number;
  limit: number;
  order: "asc" | "desc";
  zoneId?: number;
  causalClass?: CausaIncidencia;
  severity?: GravedadIncidencia;
  countsAsAttempt?: boolean;
};
