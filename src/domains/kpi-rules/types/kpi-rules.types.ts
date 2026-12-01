export type KpiBetterDirection = "higher" | "lower";

export type KpiSemanticStatus = "on_target" | "warning" | "critical" | "no_data" | "informative";

/** Regla inmutable una vez persistida; `validTo` es el primer día en que deja de regir. */
export interface KpiRuleVersion {
  ruleVersionId: number;
  deliveryZoneId: number | null;
  targetValue: number;
  criticalValue: number;
  minSample: number;
  evaluationWindowDays: number;
  alertCountThreshold: number | null;
  alertWindowDays: number | null;
  changeReason: string;
  exceptionJustification: string | null;
  validFrom: string;
  validTo: string | null;
}

export interface KpiRuleItem {
  code: string;
  name: string;
  betterDirection: KpiBetterDirection;
  unit: "percent" | "per_100_vehicle_days" | "days";
  rule: KpiRuleVersion | null;
}

export interface KpiRulesResponse {
  day: string;
  zoneId: number | null;
  items: KpiRuleItem[];
}

export interface KpiRulePermissions {
  canEditAll: boolean;
  kpiCodes: string[];
}

export interface KpiRuleActor {
  id: number;
  username: string | null;
}

export interface KpiRuleHistoryEntry {
  rule: KpiRuleVersion;
  previous: KpiRuleVersion | null;
  previousVersionId: number | null;
  createdBy: KpiRuleActor;
  createdAt: string;
  closedBy: KpiRuleActor | null;
  closedAt: string | null;
  closeReason: string | null;
}

export interface KpiRuleHistoryResponse {
  code: string;
  entries: KpiRuleHistoryEntry[];
}

/** Solo los campos aceptados por POST /kpi-rules/:code/versions. */
export interface CreateKpiRuleVersionPayload {
  deliveryZoneId: number | null;
  targetValue: number;
  criticalValue: number;
  minSample: number;
  evaluationWindowDays: number;
  alertCountThreshold: number | null;
  alertWindowDays: number | null;
  changeReason: string;
  exceptionJustification?: string;
  validFrom: string;
}

/** POST /kpi-rules/:code/retire. Cierra la regla abierta de un ámbito sin reemplazarla: desde `validTo` el KPI queda Informativo. */
export interface RetireKpiRulePayload {
  /** Zona de la excepción; null es la regla global. */
  deliveryZoneId: number | null;
  /** Primer día sin regla (YYYY-MM-DD): hoy o después, y no antes de que la regla empiece. */
  validTo: string;
  reason: string;
}

export interface KpiRuleRetired {
  code: string;
  deliveryZoneId: number | null;
  ruleVersionId: number;
  validTo: string;
}
