import type { EvaluacionKpi } from "./kpi.types";

/*
 * Dashboard Recojos y devoluciones (ST-387.3): dos relojes independientes.
 * KPI 6 (GET /reports/pickup-appointments): citas de recojo a proveedor cumplidas dentro de la ventana aceptada.
 * KPI 7 (GET /reports/rma-receipts): mediana de días entre la aprobación de Inventarios y la recepción física.
 */

export type CategoriaCita = "onTime" | "late" | "failed" | "pendingOverdue" | "cancelledAfterExpiry" | "notDue" | "cancelledBeforeExpiry" | "unknownTiming";

export interface CitaRecojo {
  dispatchId: number;
  purchaseOrderRef: string | null;
  supplierId: string | null;
  supplierName: string | null;
  category: CategoriaCita;
  status: string;
  windowStart: string;
  windowEnd: string;
  windowSource: string;
  appointmentCount: number;
  replacedAfterExpiry: boolean;
  hasReconstructedVersions: boolean;
  pickedUpAt: string | null;
  cancelledAt: string | null;
  delayMinutes: number | null;
}

export interface MetaPagina {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ReporteCitasRecojo {
  kpiCode: string;
  formula: string;
  dateBasis: string;
  period: { from: string; to: string };
  asOf: string;
  value: number | null;
  numerator: number;
  denominator: number;
  n: number;
  unavailableReason: string | null;
  counts: Record<CategoriaCita, number>;
  filtered: boolean;
  evaluation: EvaluacionKpi | null;
  ruleVersionId: number | null;
  data: CitaRecojo[];
  meta: MetaPagina;
}

export type CategoriaRma = "received" | "receivedWithoutApproval" | "inconsistentDates" | "open" | "failed" | "cancelled";

export interface ResumenRmaPendiente {
  count: number;
  measuredCount: number;
  medianAgeDays: number | null;
  oldestAgeDays: number | null;
}

export interface Rma {
  rmaId: string;
  category: CategoriaRma;
  pickupDispatchId: number | null;
  pickupStatus: string | null;
  approvedAt: string | null;
  receivedAt: string | null;
  receivedResult: string | null;
  receivedStatus: string | null;
  receiptCorrected: boolean;
  crmCaseId: string | null;
  cancelledAt: string | null;
  cancellationSource: string | null;
  days: number | null;
}

export interface ReporteRma {
  kpiCode: string;
  formula: string;
  dateBasis: string;
  period: { from: string; to: string };
  asOf: string;
  value: number | null;
  n: number;
  unavailableReason: string | null;
  receivedCount: number;
  receivedWithoutApprovalCount: number;
  inconsistentDatesCount: number;
  withoutCrmCorrelationCount: number;
  open: ResumenRmaPendiente;
  failed: ResumenRmaPendiente;
  cancelled: ResumenRmaPendiente;
  filtered: boolean;
  evaluation: EvaluacionKpi | null;
  ruleVersionId: number | null;
  data: Rma[];
  meta: MetaPagina;
}

export type ParamsCitas = {
  from: string;
  to: string;
  page: number;
  limit: number;
  supplierId?: string;
  warehouseId?: number;
  category?: CategoriaCita;
};

export type ParamsRma = {
  from: string;
  to: string;
  page: number;
  limit: number;
  warehouseId?: number;
  category?: CategoriaRma;
};
