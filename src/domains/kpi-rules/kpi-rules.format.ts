import type { KpiBetterDirection, KpiRuleVersion, KpiSemanticStatus } from "./types/kpi-rules.types";

export const KPI_STATUS_LEGEND: ReadonlyArray<{
  status: KpiSemanticStatus;
  label: string;
  description: string;
  className: string;
}> = [
  { status: "on_target", label: "En meta", description: "El valor alcanza el objetivo.", className: "border-emerald-700 bg-emerald-700 text-white" },
  { status: "warning", label: "Alerta", description: "El valor está entre la meta y el límite crítico.", className: "border-amber-700 bg-amber-700 text-white" },
  { status: "critical", label: "Crítico", description: "El valor superó el límite crítico.", className: "border-rose-700 bg-rose-700 text-white" },
  { status: "no_data", label: "Sin datos", description: "La muestra o el valor no permite evaluar el KPI.", className: "border-slate-600 bg-slate-600 text-white" },
  { status: "informative", label: "Informativo", description: "No hay una regla vigente para ese ámbito y fecha.", className: "border-blue-700 bg-blue-700 text-white" },
];

const STATUS_BY_ID = Object.fromEntries(KPI_STATUS_LEGEND.map((item) => [item.status, item])) as Record<KpiSemanticStatus, (typeof KPI_STATUS_LEGEND)[number]>;

export function semanticStatus(status: KpiSemanticStatus) {
  return STATUS_BY_ID[status];
}

export function unitLabel(unit: string): string {
  switch (unit) {
    case "percent": return "%";
    case "per_100_vehicle_days": return "por 100 días-vehículo";
    case "days": return "días";
    default: return unit;
  }
}

export function directionLabel(direction: KpiBetterDirection): string {
  return direction === "higher" ? "Mayor es mejor" : "Menor es mejor";
}

export function formatKpiValue(value: number, unit: string): string {
  const formatted = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 2 }).format(value);
  return unit === "percent" ? `${formatted} %` : `${formatted} ${unitLabel(unit)}`;
}

export function boliviaToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "America/La_Paz",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${value.year}-${value.month}-${value.day}`;
}

/** Interpreta YYYY-MM-DD como fecha calendario de Bolivia, sin desplazarla por UTC. */
export function formatKpiDate(value: string | null | undefined): string {
  if (!value) return "Sin fecha de cierre";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  const calendarDate = new Date(Number(year), Number(month) - 1, Number(day), 12);
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeZone: "America/La_Paz",
  }).format(calendarDate);
}

export function formatKpiDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/La_Paz",
  }).format(date);
}

export function ruleScopeLabel(rule: Pick<KpiRuleVersion, "deliveryZoneId">, zoneName?: string): string {
  if (rule.deliveryZoneId === null) return "Global";
  return zoneName ? `Zona ${zoneName}` : `Zona #${rule.deliveryZoneId}`;
}
