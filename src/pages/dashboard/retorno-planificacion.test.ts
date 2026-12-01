import { describe, expect, it } from "vitest";
import { recuperarRutaPlanificacion } from "./retorno-planificacion";

describe("retorno al dashboard Planificación", () => {
  it("conserva los filtros si el destino pertenece a la ruta del indicador", () => {
    expect(recuperarRutaPlanificacion("/app/reportes/planificacion?desde=2026-11-01&hasta=2026-11-30&zona=4&turno=afternoon"))
      .toBe("/app/reportes/planificacion?desde=2026-11-01&hasta=2026-11-30&zona=4&turno=afternoon");
  });

  it("rechaza destinos externos y otras páginas del portal", () => {
    expect(recuperarRutaPlanificacion("https://example.com/app/reportes/planificacion")).toBeNull();
    expect(recuperarRutaPlanificacion("//example.com/app/reportes/planificacion")).toBeNull();
    expect(recuperarRutaPlanificacion("/app/tablero")).toBeNull();
    expect(recuperarRutaPlanificacion("/app/reportes/planificacion/../tablero")).toBeNull();
    expect(recuperarRutaPlanificacion(null)).toBeNull();
  });
});
