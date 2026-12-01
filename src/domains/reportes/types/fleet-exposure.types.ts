import type { KpiSemanticStatus } from "@/domains/kpi-rules";
import type { QueryParams } from "@/shared/lib/base.service";

export type ExposureShift = "morning" | "afternoon";
export type ExposureGranularity = "day" | "week";
export type DelayCause =
  | "driver_controllable"
  | "impossible_route"
  | "vehicle_failure"
  | "customer_change"
  | "force_majeure"
  | "other_external"
  | "unattributed";

export interface KpiEvaluation {
  status: KpiSemanticStatus;
  label: string;
  reason: string | null;
  detail: string | null;
  sample: number;
}

export interface ExposureFilters extends QueryParams {
  from: string;
  to: string;
  vehicleType?: string;
  shift?: ExposureShift;
  granularity?: ExposureGranularity;
}

export interface ExposurePageParams extends ExposureFilters {
  page: number;
  limit: number;
}

export interface FleetFailureEventsParams extends QueryParams {
  from: string;
  to: string;
  page: number;
  limit: number;
}

export interface DelayCasesParams extends ExposurePageParams {
  driverId: number;
  cause?: DelayCause;
}

export interface ExposurePagination {
  page: number;
  limit: number;
  pages: number;
  total: number;
}

export interface PaginatedResponse<TItem> {
  data: TItem[];
  meta: ExposurePagination;
}

export interface FleetLeftOut {
  accidents: number;
  routineMaintenance: number;
  voided: number;
  outsideOperation: number;
}

export interface FleetTrendPoint {
  period: string;
  failures: number;
  vehicleDays: number;
  value: number | null;
}

export interface FleetFailureReport {
  ruleVersion: string;
  from: string;
  to: string;
  unit: "per_100_vehicle_days";
  value: number | null;
  nd: string | null;
  failures: number;
  vehicleDays: number;
  vehicles: number;
  reconstructedDays: number;
  leftOut: FleetLeftOut;
  evaluation: KpiEvaluation;
  trend: FleetTrendPoint[];
}

export interface FleetVehicle {
  vehicleId: number;
  plate: string;
  vehicleType: string;
  vehicleDays: number;
  failures: number;
  minor: number;
  moderate: number;
  critical: number;
  lastFailureAt: string | null;
  lastMaintenanceId: number | null;
  lastMaintenanceStatus: string | null;
  lastMaintenanceAt: string | null;
  openInspectionAlert: boolean;
  value: number | null;
  evaluation: KpiEvaluation;
}

export interface FleetFailureEvent {
  failureId: number;
  occurredAt: string;
  reportedAt: string;
  classification: string;
  incidentTypeCode: string;
  severity: string;
  plate: string;
  routeBatchId: number | null;
  driverId: number | null;
  vehicleMaintenanceId: number | null;
  maintenanceStatus: string | null;
  dispatchIncidentId: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  countsAsFailure: boolean;
}

export interface DelayFigures {
  value: number | null;
  nd: string | null;
  opportunities: number;
  late: number;
  attributable: number;
  unattributed: number;
  evaluation: KpiEvaluation;
}

export type DelayByCause = Record<DelayCause, number>;

export interface DelayTrendPoint {
  period: string;
  opportunities: number;
  late: number;
  attributable: number;
  unattributed: number;
  value: number | null;
}

export interface DriverDelayReport extends DelayFigures {
  ruleVersion: string;
  asOf: string;
  from: string;
  to: string;
  unit: "percentage";
  byCause: DelayByCause;
  notExecutable: number;
  withoutClosingTime: number;
  trend: DelayTrendPoint[];
}

export interface DriverDelayRow extends DelayFigures {
  driverId: number;
  driverName: string;
}

export interface DelayCase {
  dispatchId: number;
  trackingCode: string | null;
  driverId: number;
  driverName: string;
  routeBatchId: number;
  zoneId: number | null;
  shift: ExposureShift;
  windowStart: string;
  windowEnd: string;
  status: string;
  closedAt: string | null;
  cause: DelayCause;
  causeReason: string | null;
  confirmedByUserId: number | null;
  confirmedAt: string | null;
}
