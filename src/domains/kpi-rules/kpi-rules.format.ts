import type { KpiBetterDirection, KpiRuleVersion, KpiSemanticStatus } from "./types/kpi-rules.types";

export const KPI_STATUS_LEGEND: ReadonlyArray<{
  status: KpiSemanticStatus;
  label: string;
  description: string;
  className: string;
}> = [
  { status: "on_target", label: "En meta", description: "El valor alcanza el objetivo.", className: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200" },
  { status: "warning", label: "Alerta", description: "El valor está entre la meta y el límite crítico.", className: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" },
  { status: "critical", label: "Crítico", description: "El valor superó el límite crítico.", className: "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200" },
  { status: "no_data", label: "Sin datos", description: "La muestra o el valor no permite evaluar el KPI.", className: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200" },
  { status: "informative", label: "Informativo", description: "No hay una regla vigente para ese ámbito y fecha.", className: "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200" },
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
