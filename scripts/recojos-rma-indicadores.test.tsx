// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
const { default: api } = await import("@/shared/lib/axios");
const { RecojosTablero } = await import("@/domains/indicadores");
// oxlint-disable-next-line no-restricted-imports -- las pruebas revisan las reglas directamente.
const reglas = await import("@/domains/indicadores/recojos.reglas");

const evaluacion = (e: Record<string, unknown> = {}) => ({
  code: "x", betterDirection: "higher", day: "2026-11-30", zoneId: null, value: 92, sample: 50,
  status: "informative", label: "Informativo", reason: "no_rule", detail: null, ruleVersionId: null, rule: null, ...e,
});
const CONTEOS = { onTime: 46, late: 2, failed: 0, pendingOverdue: 2, cancelledAfterExpiry: 0, notDue: 7, cancelledBeforeExpiry: 1, unknownTiming: 0 };
const citas = (c: Record<string, unknown> = {}) => ({
  kpiCode: "supplier_pickup_on_time", formula: "x", dateBasis: "window_end", period: { from: "2026-11-01", to: "2026-11-30" }, asOf: "2026-11-30T15:00:00Z",
  value: 92, numerator: 46, denominator: 50, n: 50, unavailableReason: null, counts: CONTEOS, filtered: false, evaluation: evaluacion(), ruleVersionId: null,
  data: [{ dispatchId: 501, purchaseOrderRef: "OC-77", supplierId: "SUP-1", supplierName: "Distribuidora Andina", category: "pendingOverdue", status: "pickup_scheduled",
    windowStart: "2026-11-20T12:00:00Z", windowEnd: "2026-11-20T14:00:00Z", windowSource: "rescheduled", appointmentCount: 2, replacedAfterExpiry: true, hasReconstructedVersions: false,
    pickedUpAt: null, cancelledAt: null, delayMinutes: 3000 }],
  meta: { page: 1, limit: 10, total: 21, pages: 3 },
  ...c,
});
const pendiente = (count: number, medianAgeDays: number | null, oldestAgeDays: number | null) => ({ count, measuredCount: count, medianAgeDays, oldestAgeDays });
const rma = (r: Record<string, unknown> = {}) => ({
  kpiCode: "rma_receipt_cycle", formula: "x", dateBasis: "received_at_or_approved_at", period: { from: "2026-11-01", to: "2026-11-30" }, asOf: "2026-11-30T15:00:00Z",
  value: 3.4, n: 26, unavailableReason: null, receivedCount: 26, receivedWithoutApprovalCount: 1, inconsistentDatesCount: 0, withoutCrmCorrelationCount: 2,
  open: pendiente(8, 4, 7), failed: pendiente(1, 6, 6), cancelled: pendiente(0, null, null), filtered: false,
  evaluation: evaluacion({ code: "rma_receipt_cycle", betterDirection: "lower", status: "warning", label: "Alerta", reason: null, ruleVersionId: 3, rule: { ruleVersionId: 3, targetValue: 3, criticalValue: 5 } }),
  ruleVersionId: 3,
  data: [{ rmaId: "RMA-071", category: "open", pickupDispatchId: 900, pickupStatus: "picked_up_in_transit", approvedAt: "2026-11-17T12:00:00Z", receivedAt: null, receivedResult: null,
    receivedStatus: null, receiptCorrected: false, crmCaseId: "CRM-1", cancelledAt: null, cancellationSource: null, days: 7 }],
  meta: { page: 1, limit: 10, total: 9, pages: 1 },
  ...r,
});

let respuestas: Record<string, unknown>;
let get: ReturnType<typeof vi.fn>;
const pedidos = (ruta: string) => get.mock.calls.filter(([u, c]) => u === ruta && c.params.limit === 10).map(([, c]) => c.params);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-30T15:00:00Z"));
});
afterAll(() => vi.useRealTimers());
beforeEach(() => {
  respuestas = {
    "/reports/pickup-appointments": citas(),
    "/reports/rma-receipts": rma(),
    "/warehouses": { data: [{ id: 1, name: "Central" }, { id: 2, name: "El Alto" }] },
  };
  get = vi.fn(async (ruta: string) => {
    const r = respuestas[ruta];
    if (r instanceof Error) throw r;
    return { data: r };
  });
  vi.spyOn(api, "get").mockImplementation(get as never);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Ubicacion() {
  return <output data-testid="ubicacion">{useLocation().search}</output>;
}
function abrir(ruta = "/app/reportes/recojos-rma") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <RecojosTablero />
        <Ubicacion />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const kpi6 = () => screen.findByRole("region", { name: /KPI 06 Recojos dentro de cita/ });
const kpi7 = () => screen.findByRole("region", { name: /KPI 07 Ciclo físico de RMA/ });

describe("reglas de Recojos y devoluciones (ST-387.4)", () => {
  it("cada sección arma sus propios parámetros", () => {
    const f = reglas.leerFiltrosRecojos(new URLSearchParams("proveedor=SUP-1&almacenCita=2&categoriaCita=late&almacenRma=1&categoriaRma=open&paginaRma=2"));
    expect(reglas.paramsCitas(f)).toEqual({ from: "2026-11-01", to: "2026-11-30", page: 1, limit: 10, supplierId: "SUP-1", warehouseId: 2, category: "late" });
    expect(reglas.paramsRma(f)).toEqual({ from: "2026-11-01", to: "2026-11-30", page: 2, limit: 10, warehouseId: 1, category: "open" });
  });

  it("textos con unidades distintas y N/D en vez de cero", () => {
    expect(reglas.formatearDias(3.4)).toBe("3,4 días");
    expect(reglas.formatearDias(null)).toBe("N/D");
    expect(reglas.fraseCitas(46, 50)).toBe("46 de 50 citas vencidas cumplidas");
    expect(reglas.detalleAbiertas({ count: 8, oldestAgeDays: 7 })).toBe("8 abiertas aprobadas en el período; la más antigua lleva 7,0 días");
  });

  it("traduce la fecha base de cada cohorte y no expone códigos desconocidos", () => {
    expect(reglas.etiquetaFechaBaseCitas("window_end")).toMatch(/fin de la ventana aceptada/i);
    expect(reglas.etiquetaFechaBaseRma("received_at_or_approved_at")).toMatch(/recepción física.*aprobación de Inventarios/i);
    expect(reglas.etiquetaFechaBaseRma("future_backend_code")).toMatch(/fecha de cohorte informada por el servicio/i);
  });

  it("detecta una lectura mixta si baja la mediana y aumenta la cohorte abierta", () => {
    expect(reglas.hayTendenciaMixtaRma([
      { mediana: 5, abiertas: 3, duracionDias: 4 },
      { mediana: 3, abiertas: 7, duracionDias: 4 },
    ])).toBe(true);
    expect(reglas.hayTendenciaMixtaRma([
      { mediana: 5, abiertas: 3, duracionDias: 4 },
      { mediana: 3, abiertas: 3, duracionDias: 4 },
    ])).toBe(false);
    expect(reglas.hayTendenciaMixtaRma([
      { mediana: 5, abiertas: 3, duracionDias: 4 },
      { mediana: null, abiertas: 7, duracionDias: 4 },
    ])).toBe(false);
    expect(reglas.hayTendenciaMixtaRma([
      { mediana: 5, abiertas: 3, duracionDias: 2 },
      { mediana: 3, abiertas: 7, duracionDias: 4 },
    ])).toBe(false);
  });

  it("descarta categorías de URL que solo existen en Object.prototype", () => {
    const f = reglas.leerFiltrosRecojos(new URLSearchParams("categoriaCita=constructor&categoriaRma=toString"));
    expect(f.categoriaCita).toBeNull();
    expect(f.categoriaRma).toBeNull();
  });
});

describe("dashboard Recojos y devoluciones (ST-387.4)", () => {
  it("dos tarjetas con su propio estado: KPI 6 informativo y KPI 7 en alerta", async () => {
    abrir();
    const seis = await kpi6();
    expect(seis.getAttribute("data-estado")).toBe("informative");
    expect(within(seis).getByText("92,0 %")).toBeTruthy();
    expect(within(seis).getByText("46 de 50 citas vencidas cumplidas")).toBeTruthy();
    const siete = await kpi7();
    expect(siete.getAttribute("data-estado")).toBe("warning");
    expect(within(siete).getByText("3,4 días")).toBeTruthy();
    expect(within(siete).getByText("Mediana de 26 devoluciones recibidas")).toBeTruthy();
    expect(within(siete).getByText(/Desbloquear retornos abiertos/)).toBeTruthy();
    // ST-388.4: la meta del KPI 7 se escribe en días, no en porcentaje.
    expect(within(siete).getByText("Meta 3,0 días · crítico 5,0 días · regla v3")).toBeTruthy();
    expect(within(seis).getByText(/fin de la ventana aceptada/i)).toBeTruthy();
    expect(within(siete).getByText(/recepción física.*aprobación de Inventarios/i)).toBeTruthy();
    expect(within(seis).getByRole("img", { name: /tendencia.*citas/i })).toBeTruthy();
    expect(within(siete).getByRole("img", { name: /tendencia de la mediana/i })).toBeTruthy();
  });

  it("los abiertos no se esconden detrás de la mediana y cada caso abre su recojo", async () => {
    abrir();
    await kpi7();
    const trabajo = within(screen.getByRole("region", { name: "RMA · el trabajo que falta" }));
    expect(trabajo.getByText("8")).toBeTruthy();
    expect(trabajo.getByText(/Antigüedad al corte/)).toBeTruthy();
    const tabla = within(screen.getByRole("table", { name: "Devoluciones RMA" }));
    expect(tabla.getByRole("link", { name: "Abrir el despacho 900 de la devolución RMA-071" }).getAttribute("href")).toContain("/app/despachos/900?returnTo=");
    expect(tabla.getAllByRole("columnheader").every((header) => header.getAttribute("scope") === "col")).toBe(true);
    expect(tabla.getByText("7,0 días").className).toContain("text-destructive");
    const citasTabla = within(screen.getByRole("table", { name: "Citas de recojo" }));
    expect(citasTabla.getByRole("link", { name: "Abrir el despacho 501 del recojo" }).getAttribute("href")).toContain("/app/despachos/501?returnTo=");
    expect(citasTabla.getByText(/cuenta la aceptada/)).toBeTruthy();
  });

  it("los filtros de cada sección solo consultan su endpoint", async () => {
    const user = userEvent.setup();
    abrir();
    await kpi6();
    const antesRma = pedidos("/reports/rma-receipts").length;
    await user.selectOptions(screen.getByLabelText("Almacén destino"), "2");
    await waitFor(() => expect(pedidos("/reports/pickup-appointments").at(-1)).toMatchObject({ warehouseId: 2 }));
    expect(pedidos("/reports/rma-receipts")).toHaveLength(antesRma);
    expect(screen.getByTestId("ubicacion").textContent).toContain("almacenCita=2");
  });

  it("cambiar un filtro de RMA conserva la página elegida en citas", async () => {
    const user = userEvent.setup();
    abrir("/app/reportes/recojos-rma?paginaCita=2&paginaRma=3");
    await Promise.all([kpi6(), kpi7()]);
    const citasAntes = pedidos("/reports/pickup-appointments").length;
    await user.selectOptions(screen.getByLabelText("Categoría de la devolución"), "open");
    await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toContain("paginaCita=2"));
    expect(screen.getByTestId("ubicacion").textContent).not.toContain("paginaRma=");
    await waitFor(() => expect(pedidos("/reports/rma-receipts").at(-1)).toMatchObject({ category: "open" }));
    expect(pedidos("/reports/pickup-appointments")).toHaveLength(citasAntes);
  });

  it("cambiar un filtro de citas conserva la página elegida en RMA", async () => {
    const user = userEvent.setup();
    abrir("/app/reportes/recojos-rma?paginaCita=2&paginaRma=3");
    await kpi6();
    await user.selectOptions(screen.getByLabelText("Categoría de la cita"), "late");
    await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toContain("paginaRma=3"));
    expect(screen.getByTestId("ubicacion").textContent).not.toContain("paginaCita=");
  });

  it("advierte si la mediana baja mientras aumentan las abiertas", async () => {
    get.mockImplementation(async (ruta: string, config: { params: { from?: string; to?: string; limit: number } }) => {
      if (ruta === "/reports/rma-receipts" && config.params.limit === 1) {
        const antes = (config.params.to ?? "") < "2026-11-15";
        return { data: rma({ value: antes ? 5.2 : 3.4, open: pendiente(antes ? 3 : 8, 4, 7) }) };
      }
      const respuesta = respuestas[ruta];
      if (respuesta instanceof Error) throw respuesta;
      return { data: respuesta };
    });
    abrir();
    expect(await screen.findByRole("status", { name: /lectura mixta/i })).toBeTruthy();
    expect(screen.getByText(/no representa una mejora global/i)).toBeTruthy();
  });

  it("anuncia a los lectores de pantalla que las métricas siguen cargando", () => {
    get.mockImplementation(() => new Promise(() => undefined));
    abrir();
    expect(screen.getByRole("status", { name: /cargando recojos dentro de cita/i })).toBeTruthy();
    expect(screen.getByRole("status", { name: /cargando ciclo físico de rma/i })).toBeTruthy();
  });

  it("regresa al dashboard conservando el período y los filtros", async () => {
    abrir("/app/reportes/recojos-rma?desde=2026-11-01&hasta=2026-11-30&almacenRma=2&categoriaRma=open");
    const enlace = await screen.findByRole("link", { name: "Abrir el despacho 900 de la devolución RMA-071" });
    expect(enlace.getAttribute("href")).toContain("?returnTo=%2Fapp%2Freportes%2Frecojos-rma%3F");
    expect(enlace.getAttribute("href")).toContain("almacenRma%3D2");
    expect(enlace.getAttribute("href")).toContain("categoriaRma%3Dopen");
  });

  it("si una sección falla la otra sigue mostrando su avance", async () => {
    const config = { url: "/reports/rma-receipts", headers: new AxiosHeaders() };
    respuestas["/reports/rma-receipts"] = new AxiosError("x", "ERR_BAD_REQUEST", config, {}, { status: 500, statusText: "", data: { statusCode: 500, error: "INTERNAL", message: "x" }, headers: {}, config });
    abrir();
    expect(await screen.findByText("No pudimos cargar las devoluciones")).toBeTruthy();
    expect(within(await kpi6()).getByText("92,0 %")).toBeTruthy();
  });

  it("un corte por proveedor no se evalúa contra la meta y lo explica", async () => {
    respuestas["/reports/pickup-appointments"] = citas({ filtered: true, evaluation: null });
    abrir("/app/reportes/recojos-rma?proveedor=SUP-1");
    const seis = within(await kpi6());
    expect(seis.getByText("Sin evaluar")).toBeTruthy();
    expect(seis.getByText(/no es el indicador/)).toBeTruthy();
  });
});
