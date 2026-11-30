import { describe, expect, it } from "vitest";

import { createKpiRuleSchema, formToKpiRulePayload, ruleToFormValues, type KpiRuleFormValues } from "./kpi-rule.schema";

const KPI_PORCENTAJE = { betterDirection: "higher" as const, unit: "percent" as const };
const KPI_DIAS = { betterDirection: "lower" as const, unit: "days" as const };
const FECHA_MINIMA = "2026-11-30";
const REGLA_VALIDA: KpiRuleFormValues = {
  targetValue: "90.5",
  criticalValue: "80",
  minSample: "10",
  evaluationWindowDays: "30",
  alertCountThreshold: "",
  alertWindowDays: "",
  validFrom: "2026-12-01",
  changeReason: "Ajuste acordado con Operaciones",
  exceptionJustification: "",
};

describe("configuración de KPI", () => {
  it("acepta meta y límite crítico según la dirección del indicador", () => {
    expect(createKpiRuleSchema(KPI_PORCENTAJE, null, FECHA_MINIMA).safeParse(REGLA_VALIDA).success).toBe(true);
    expect(createKpiRuleSchema(KPI_DIAS, null, FECHA_MINIMA).safeParse({
      ...REGLA_VALIDA,
      targetValue: "3",
      criticalValue: "6",
    }).success).toBe(true);
  });

  it("rechaza porcentajes fuera de rango y más de dos decimales", () => {
    const schema = createKpiRuleSchema(KPI_PORCENTAJE, null, FECHA_MINIMA);
    expect(schema.safeParse({ ...REGLA_VALIDA, targetValue: "100.01" }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, criticalValue: "80.125" }).success).toBe(false);
  });

  it("exige que el límite crítico quede del lado desfavorable de la meta", () => {
    const higherError = createKpiRuleSchema(KPI_PORCENTAJE, null, FECHA_MINIMA)
      .safeParse({ ...REGLA_VALIDA, criticalValue: "95" });
    const lowerError = createKpiRuleSchema(KPI_DIAS, null, FECHA_MINIMA)
      .safeParse({ ...REGLA_VALIDA, targetValue: "3", criticalValue: "2" });

    expect(higherError.success).toBe(false);
    expect(lowerError.success).toBe(false);
  });

  it("requiere muestra y ventana de evaluación en sus rangos", () => {
    const schema = createKpiRuleSchema(KPI_PORCENTAJE, null, FECHA_MINIMA);
    expect(schema.safeParse({ ...REGLA_VALIDA, minSample: "0" }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, evaluationWindowDays: "367" }).success).toBe(false);
  });

  it("exige completar juntos los dos campos de alerta opcional", () => {
    const schema = createKpiRuleSchema(KPI_PORCENTAJE, null, FECHA_MINIMA);
    expect(schema.safeParse({ ...REGLA_VALIDA, alertCountThreshold: "3" }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, alertCountThreshold: "3", alertWindowDays: "7" }).success).toBe(true);
  });

  it("valida vigencia, motivo y justificación de ámbito por zona", () => {
    const schema = createKpiRuleSchema(KPI_PORCENTAJE, 12, FECHA_MINIMA);
    expect(schema.safeParse({ ...REGLA_VALIDA, validFrom: "2026-02-30", exceptionJustification: "Por demanda" }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, validFrom: "2026-11-29", exceptionJustification: "Por demanda" }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, exceptionJustification: "" }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, changeReason: "  " }).success).toBe(false);
    expect(schema.safeParse({ ...REGLA_VALIDA, exceptionJustification: "Por demanda estacional" }).success).toBe(true);
  });

  it("carga valores persistidos y convierte solo el contrato permitido por el backend", () => {
    const values = ruleToFormValues({
      ruleVersionId: 7,
      deliveryZoneId: null,
      targetValue: 90,
      criticalValue: 80,
      minSample: 15,
      evaluationWindowDays: 30,
      alertCountThreshold: null,
      alertWindowDays: null,
      changeReason: "Regla previa",
      exceptionJustification: null,
      validFrom: "2026-11-01",
      validTo: null,
    }, FECHA_MINIMA);
    const payload = formToKpiRulePayload({ ...REGLA_VALIDA, ...values, changeReason: "Cambio" }, null);

    expect(values.validFrom).toBe(FECHA_MINIMA);
    expect(payload).toEqual({
      deliveryZoneId: null,
      targetValue: 90,
      criticalValue: 80,
      minSample: 15,
      evaluationWindowDays: 30,
      alertCountThreshold: null,
      alertWindowDays: null,
      changeReason: "Cambio",
      validFrom: FECHA_MINIMA,
    });
    expect("betterDirection" in payload).toBe(false);
    expect("unit" in payload).toBe(false);
  });
});
