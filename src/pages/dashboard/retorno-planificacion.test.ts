import { describe, expect, it } from "vitest";
import { recuperarRutaPlanificacion, recuperarRetornoDashboard } from "./retorno-planificacion";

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

describe("retorno seguro a dashboards", () => {
  it("permite regresar a Calidad, Planificación o Recojos y RMA conservando sus filtros", () => {
    expect(recuperarRetornoDashboard("/app/reportes/calidad?causa=vehicle&zona=2"))
      .toEqual({ ruta: "/app/reportes/calidad?causa=vehicle&zona=2", etiqueta: "Calidad" });
    expect(recuperarRetornoDashboard("/app/reportes/planificacion?turno=morning"))
      .toEqual({ ruta: "/app/reportes/planificacion?turno=morning", etiqueta: "Planificación" });
    expect(recuperarRetornoDashboard("/app/reportes/recojos-rma?almacenRma=2&categoriaRma=open"))
      .toEqual({ ruta: "/app/reportes/recojos-rma?almacenRma=2&categoriaRma=open", etiqueta: "Recojos y RMA" });
  });

  it("rechaza redirecciones externas y rutas no permitidas", () => {
    expect(recuperarRetornoDashboard("https://example.com/app/reportes/calidad")).toBeNull();
    expect(recuperarRetornoDashboard("//example.com/app/reportes/calidad")).toBeNull();
    expect(recuperarRetornoDashboard("/app/reportes/calidad/../tablero")).toBeNull();
    expect(recuperarRetornoDashboard("/app/reportes/recojos-rma/../tablero")).toBeNull();
  });
});
