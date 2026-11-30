import { z } from "zod";

import type {
  CreateKpiRuleVersionPayload,
  KpiBetterDirection,
  KpiRuleItem,
  KpiRuleVersion,
} from "../types/kpi-rules.types";

export interface KpiRuleFormValues {
  targetValue: string;
  criticalValue: string;
  minSample: string;
  evaluationWindowDays: string;
  alertCountThreshold: string;
  alertWindowDays: string;
  validFrom: string;
  changeReason: string;
  exceptionJustification: string;
}

const MAX_VALUE = 99_999_999.99;
const MAX_INT4 = 2_147_483_647;
const MAX_WINDOW_DAYS = 366;
const DECIMAL_PATTERN = /^(?:\d+)(?:\.\d{1,2})?$/;
const INTEGER_PATTERN = /^\d+$/;

function dateIsValid(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const candidate = new Date(year, month - 1, day, 12);
  return candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day;
}

function decimalField(label: string, unit: KpiRuleItem["unit"]) {
  return z.string().trim()
    .min(1, `${label} es obligatorio.`)
    .regex(DECIMAL_PATTERN, "Usa un número no negativo con hasta dos decimales.")
    .refine((value) => Number(value) <= MAX_VALUE, `El valor no puede superar ${MAX_VALUE}.`)
    .refine((value) => unit !== "percent" || Number(value) <= 100, "Un porcentaje no puede superar 100.");
}

function integerField(label: string, min: number, max: number, required = true) {
  let field = z.string().trim();
  if (required) field = field.min(1, `${label} es obligatorio.`);
  return field
    .refine((value) => !value || INTEGER_PATTERN.test(value), `${label} debe ser un número entero.`)
    .refine((value) => !value || (Number(value) >= min && Number(value) <= max), `${label} debe estar entre ${min} y ${max}.`);
}

export function createKpiRuleSchema(
  kpi: Pick<KpiRuleItem, "betterDirection" | "unit">,
  zoneId: number | null,
  minDate: string,
) {
  return z.object({
    targetValue: decimalField("La meta", kpi.unit),
    criticalValue: decimalField("El límite crítico", kpi.unit),
    minSample: integerField("La muestra mínima", 1, MAX_INT4),
    evaluationWindowDays: integerField("El período de evaluación", 1, MAX_WINDOW_DAYS),
    alertCountThreshold: integerField("La cantidad de eventos", 1, MAX_INT4, false),
    alertWindowDays: integerField("La ventana de alerta", 1, MAX_WINDOW_DAYS, false),
    validFrom: z.string()
      .refine(dateIsValid, "Ingresa una fecha válida en formato AAAA-MM-DD.")
      .refine((value) => value >= minDate, "La vigencia no puede empezar en una fecha pasada."),
    changeReason: z.string().trim().min(1, "Explica el motivo del cambio.").max(500, "El motivo no puede superar 500 caracteres."),
    exceptionJustification: z.string().trim().max(500, "La justificación no puede superar 500 caracteres."),
  }).superRefine((values, context) => {
    const targetValue = Number(values.targetValue);
    const criticalValue = Number(values.criticalValue);
    const criticalIsOnWorseSide = kpi.betterDirection === "higher"
      ? criticalValue <= targetValue
      : criticalValue >= targetValue;

    if (values.targetValue && values.criticalValue && !criticalIsOnWorseSide) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["criticalValue"],
        message: kpi.betterDirection === "higher"
          ? "El límite crítico debe ser menor o igual a la meta."
          : "El límite crítico debe ser mayor o igual a la meta.",
      });
    }

    const hasAlertCount = values.alertCountThreshold.length > 0;
    const hasAlertWindow = values.alertWindowDays.length > 0;
    if (hasAlertCount !== hasAlertWindow) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasAlertCount ? "alertWindowDays" : "alertCountThreshold"],
        message: "Completa ambos campos de alerta o deja ambos vacíos.",
      });
    }

    if (zoneId !== null && values.exceptionJustification.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["exceptionJustification"],
        message: "Justifica por qué esta zona necesita una regla propia.",
      });
    }
  });
}

export function ruleToFormValues(rule: KpiRuleVersion | null, today: string): KpiRuleFormValues {
  return {
    targetValue: rule ? String(rule.targetValue) : "",
    criticalValue: rule ? String(rule.criticalValue) : "",
    minSample: rule ? String(rule.minSample) : "",
    evaluationWindowDays: rule ? String(rule.evaluationWindowDays) : "",
    alertCountThreshold: rule?.alertCountThreshold === null || !rule ? "" : String(rule.alertCountThreshold),
    alertWindowDays: rule?.alertWindowDays === null || !rule ? "" : String(rule.alertWindowDays),
    validFrom: today,
    changeReason: "",
    exceptionJustification: "",
  };
}

export function formToKpiRulePayload(
  values: KpiRuleFormValues,
  zoneId: number | null,
): CreateKpiRuleVersionPayload {
  const exceptionJustification = values.exceptionJustification.trim();
  return {
    deliveryZoneId: zoneId,
    targetValue: Number(values.targetValue.trim()),
    criticalValue: Number(values.criticalValue.trim()),
    minSample: Number(values.minSample.trim()),
    evaluationWindowDays: Number(values.evaluationWindowDays.trim()),
    alertCountThreshold: values.alertCountThreshold.trim() ? Number(values.alertCountThreshold.trim()) : null,
    alertWindowDays: values.alertWindowDays.trim() ? Number(values.alertWindowDays.trim()) : null,
    changeReason: values.changeReason.trim(),
    ...(zoneId === null ? {} : { exceptionJustification }),
    validFrom: values.validFrom,
  };
}

export type { KpiBetterDirection };
