import { describe, expect, it } from "vitest";
import {
  detalleCausaNdPlanificacion,
  escribirFiltrosPlanificacion,
  leerFiltrosPlanificacion,
  parametrosCasosPlanificacion,
  parametrosCoberturaPlanificacion,
  ultimoCortePlanificacion,
} from "./planificacion.reglas";
import type { PuntoTendenciaPlanificacion } from "./types/planificacion.types";

describe("filtros del dashboard Planificación", () => {
  it("construye los mismos filtros para resumen y casos paginados", () => {
    const filtros = leerFiltrosPlanificacion(new URLSearchParams("desde=2026-11-01&hasta=2026-11-30&zona=8&turno=morning&pagina=3"));

    expect(parametrosCoberturaPlanificacion(filtros)).toEqual({ from: "2026-11-01", to: "2026-11-30", zoneId: 8, shift: "morning" });
    expect(parametrosCasosPlanificacion(filtros)).toEqual({
      from: "2026-11-01", to: "2026-11-30", zoneId: 8, shift: "morning", status: "unrouted", page: 3, limit: 10,
    });
  });

  it("serializa filtros en la URL, conserva parámetros ajenos y elimina la página inicial", () => {
    const filtros = leerFiltrosPlanificacion(new URLSearchParams("desde=2026-11-01&hasta=2026-11-30&zona=8&turno=afternoon"));
    const resultado = escribirFiltrosPlanificacion({ ...filtros, pagina: 1, zona: null }, new URLSearchParams("tab=planificacion&zona=8"));

    expect(resultado.get("tab")).toBe("planificacion");
    expect(resultado.get("desde")).toBe("2026-11-01");
    expect(resultado.get("hasta")).toBe("2026-11-30");
    expect(resultado.has("zona")).toBe(false);
    expect(resultado.get("turno")).toBe("afternoon");
    expect(resultado.has("pagina")).toBe(false);
  });

  it("ignora valores de zona, turno y página que no corresponden al contrato", () => {
    const filtros = leerFiltrosPlanificacion(new URLSearchParams("zona=-2&turno=night&pagina=0"));

    expect(filtros.zona).toBeNull();
    expect(filtros.turno).toBeNull();
    expect(filtros.pagina).toBe(1);
  });
});

describe("presentación de snapshots", () => {
  it("elige el corte más reciente y no inventa una lectura si no hay snapshots", () => {
    const trend: PuntoTendenciaPlanificacion[] = [
      { date: "2026-11-01", cutoff: { id: 1, cutoffAt: "2026-11-01T11:30:00.000Z", snapshotAt: "2026-11-01T11:31:00.000Z", reviewEndTime: "07:30", routeCutoffTime: "18:00", eligibilityRuleVersion: 2, eligibilityWindowMinutes: 15 }, eligible: 2, covered: 1, unrouted: 1, excluded: 0, value: 50, nd: null },
      { date: "2026-11-02", cutoff: null, eligible: 0, covered: 0, unrouted: 0, excluded: 0, value: null, nd: "no_snapshot" },
    ];

    expect(ultimoCortePlanificacion(trend)?.id).toBe(1);
    expect(ultimoCortePlanificacion([{ ...trend[0], cutoff: null, value: null, nd: "no_snapshot" }])).toBeNull();
    expect(detalleCausaNdPlanificacion("no_snapshot")).toContain("No hubo un corte");
    expect(detalleCausaNdPlanificacion("no_eligible_dispatches")).toContain("No hubo despachos elegibles");
    expect(detalleCausaNdPlanificacion(null)).toBeNull();
  });
});
