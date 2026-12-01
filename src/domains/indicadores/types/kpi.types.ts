import type { KpiBetterDirection, KpiRuleVersion, KpiSemanticStatus } from "@/domains/kpi-rules";

/*
 * Lo que comparten los dashboards de indicadores (ES-383, ES-385, ES-387): la evaluación semántica que el back
 * calcula contra la regla vigente (ES-388). La pantalla nunca decide el color por su cuenta.
 */

/** Por qué el estado es Sin datos o Informativo; null cuando el valor sí se juzgó. */
export type MotivoEstadoKpi = "no_rule" | "no_cases" | "value_unavailable" | "sample_below_minimum";

export interface EvaluacionKpi {
  code: string;
  betterDirection: KpiBetterDirection;
  /** Día de Bolivia cuya regla se usó. */
  day: string;
  zoneId: number | null;
  value: number | null;
  sample: number;
  status: KpiSemanticStatus;
  /** Texto del estado («En meta», «Informativo»...): el color nunca va solo. */
  label: string;
  reason: MotivoEstadoKpi | string | null;
  detail: string | null;
  ruleVersionId: number | null;
  rule: KpiRuleVersion | null;
}
