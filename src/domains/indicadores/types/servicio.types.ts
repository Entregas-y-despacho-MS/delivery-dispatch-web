import type { EvaluacionKpi } from "./kpi.types";

/*
 * Dashboard Servicio y promesas (ST-383.3) sobre GET /reports/otd (ST-383.2, regla `otd-promise-v1`).
 * La cohorte es la de promesas medidas que vencieron en el rango, en cuatro clases que no se solapan.
 */

export type CausaNdOtd = "no_valid_cohort" | "history_coverage_incomplete" | string;

export interface NdOtd {
  reason: CausaNdOtd;
}

export interface FiltrosAplicadosOtd {
  zoneId: number | null;
  serviceLevelId: number | null;
  status: string | null;
}

/** Las cuatro clases: onTime + late + openOverdue + closedUndelivered = denominador. */
export interface ClasesOtd {
  onTime: number;
  late: number;
  openOverdue: number;
  closedUndelivered: number;
}

export interface ReporteOtd {
  ruleVersion: string;
  nd: NdOtd | null;
  promise: {
    breakdown: ClasesOtd;
    replacedAfterExpiryCount: number;
    reconstructedCount: number;
    unmeasurableCount: number;
  } | null;
  from: string;
  to: string;
  basis: "promise" | "deliveredAt";
  dateBasis: string;
  timeZone: string;
  asOf: string;
  filters: FiltrosAplicadosOtd;
  metrics: {
    numerator: number;
    denominator: number;
    n: number;
    percentage: number | null;
    notOnTimeCount: number;
    invalidWindowCount: number;
    excludedCancellations: { count: number; reason: string };
    unreconstructableCancellationCount: number;
    rescheduledPromiseCount: number;
  };
  firstAttempt: PrimerIntentoOtd;
  empty: boolean;
  kpiCode: string | null;
  /** true si nivel o estado recortaron la cohorte: un corte no es el indicador y no se evalúa. */
  filtered: boolean;
  evaluation: EvaluacionKpi | null;
  ruleVersionId: number | null;
}

/** Un grupo (período o fila de desglose) con sus clases y su tasa. */
export interface GrupoOtd extends ClasesOtd {
  excludedCancellations: number;
  denominator: number;
  percentage: number | null;
  nd: NdOtd | null;
}

export interface PuntoTendenciaOtd extends GrupoOtd {
  /** Primer día del período (para semanas, el lunes). */
  period: string;
}

export type GranularidadOtd = "day" | "week";
export type DimensionOtd = "date" | "zone" | "shift" | "serviceLevel";

export interface TendenciaOtd {
  from: string;
  to: string;
  granularity: GranularidadOtd;
  ruleVersion: string;
  dateBasis: string;
  timeZone: string;
  asOf: string;
  filters: FiltrosAplicadosOtd;
  unmeasurableCount: number;
  nd: NdOtd | null;
  total: GrupoOtd;
  points: PuntoTendenciaOtd[];
  empty: boolean;
}

export interface FilaDesgloseOtd extends GrupoOtd {
  key: string | null;
  label: string | null;
}

export interface DesgloseOtd {
  from: string;
  to: string;
  by: DimensionOtd;
  ruleVersion: string;
  dateBasis: string;
  timeZone: string;
  asOf: string;
  filters: FiltrosAplicadosOtd;
  unmeasurableCount: number;
  nd: NdOtd | null;
  total: GrupoOtd;
  rows: FilaDesgloseOtd[];
  empty: boolean;
}

export type ResultadoCasoOtd = "on_time" | "late" | "open_overdue" | "closed_undelivered" | "excluded_by_cancellation";

export interface CasoOtd {
  dispatchId: number;
  trackingCode: string | null;
  outcome: ResultadoCasoOtd;
  status: string;
  promise: {
    windowStart: string;
    windowEnd: string;
    source: string;
    requestedBy: string | null;
    promiseCount: number;
    replacedAfterExpiry: boolean;
    reconstructed: boolean;
  };
  shift: "morning" | "afternoon";
  closedAt: string | null;
  minutesOverdue: number | null;
  zoneId: number | null;
  zoneName: string | null;
  serviceLevelId: number | null;
  serviceLevelName: string | null;
  cancellation: { cancelledAt: string; source: string; requestedBy: string | null } | null;
}

export interface CasosOtd {
  from: string;
  to: string;
  outcome: ResultadoCasoOtd | null;
  ruleVersion: string;
  dateBasis: string;
  timeZone: string;
  asOf: string;
  filters: FiltrosAplicadosOtd;
  data: CasoOtd[];
  meta: { page: number; limit: number; pages: number; total: number };
}

export interface PrimerIntentoOtd {
  available: boolean;
  reason: string | null;
  numerator: number;
  denominator: number;
  n: number;
  percentage: number | null;
  onTimeCount: number;
  lateCount: number;
  deliveredWithoutWindowCount: number;
  failedCount: number;
  noAttemptYetCount: number;
  notReconstructableCount: number;
  dateBasis: string;
  coverage: { from: string | null; complete: boolean };
}

/** Query común de /reports/otd y sus subrutas. */
export type ParamsOtd = {
  from: string;
  to: string;
  zoneId?: number;
  serviceLevelId?: number;
};
