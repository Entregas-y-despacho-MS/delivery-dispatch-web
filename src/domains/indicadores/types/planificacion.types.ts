import type { EvaluacionKpi } from "./kpi.types";

export type TurnoPlanificacion = "morning" | "afternoon";

export interface CortePlanificacion {
  id: number;
  cutoffAt: string;
  snapshotAt: string;
  reviewEndTime: string;
  routeCutoffTime: string;
  eligibilityRuleVersion: number;
  eligibilityWindowMinutes: number;
}

export interface ConteosPlanificacion {
  eligible: number;
  covered: number;
  unrouted: number;
  excluded: number;
  value: number | null;
  nd: string | null;
}

export interface PuntoTendenciaPlanificacion extends ConteosPlanificacion {
  date: string;
  cutoff: CortePlanificacion | null;
}

export interface ReporteCoberturaPlanificacion extends ConteosPlanificacion {
  calculationVersion: string;
  from: string;
  to: string;
  daysWithSnapshot: number;
  daysWithoutSnapshot: number;
  evaluation: EvaluacionKpi;
  trend: PuntoTendenciaPlanificacion[];
}

export interface MotivoColaPlanificacion {
  code: string;
  detail: string;
}

export interface CasoColaPlanificacion {
  date: string;
  cutoffId: number;
  dispatchId: number;
  status: "unrouted";
  block: MotivoColaPlanificacion | null;
  exclusion: MotivoColaPlanificacion | null;
  routeBatchId: number | null;
  routeVersion: number | null;
  windowStart: string | null;
  zoneId: number | null;
  warehouseId: number | null;
  detailPath: string;
}

export interface CasosColaPlanificacion {
  data: CasoColaPlanificacion[];
  meta: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface FiltrosPlanificacion {
  desde: string;
  hasta: string;
  zona: number | null;
  turno: TurnoPlanificacion | null;
  pagina: number;
}

export interface ParametrosCoberturaPlanificacion {
  from: string;
  to: string;
  zoneId?: number;
  shift?: TurnoPlanificacion;
}

export interface ParametrosCasosPlanificacion extends ParametrosCoberturaPlanificacion {
  status: "unrouted";
  page: number;
  limit: number;
}
