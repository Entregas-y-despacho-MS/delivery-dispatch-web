// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
// recharts mide el contenedor con ResizeObserver, que jsdom no trae.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
const { default: api } = await import("@/shared/lib/axios");
const { ServicioTablero } = await import("@/domains/indicadores");
// oxlint-disable-next-line no-restricted-imports -- las pruebas revisan las reglas directamente.
const reglas = await import("@/domains/indicadores/servicio.reglas");
// oxlint-disable-next-line no-restricted-imports -- las pruebas revisan las reglas directamente.
const comunes = await import("@/domains/indicadores/indicadores.reglas");

const CLASES = { onTime: 314, late: 28, openOverdue: 40, closedUndelivered: 0 };
const REGLA = { ruleVersionId: 7, deliveryZoneId: null, targetValue: 90, criticalValue: 80, minSample: 30, evaluationWindowDays: 30, alertCountThreshold: null, alertWindowDays: null, changeReason: "x", exceptionJustification: null, validFrom: "2026-11-01", validTo: null };
const evaluacion = (e: Record<string, unknown> = {}) => ({
  code: "delivery_promise_compliance", betterDirection: "higher", day: "2026-11-30", zoneId: null, value: 82.2, sample: 382,
  status: "informative", label: "Informativo", reason: "no_rule", detail: null, ruleVersionId: null, rule: null, ...e,
});
const resumen = (r: Record<string, unknown> = {}) => ({
  ruleVersion: "otd-promise-v1", nd: null,
  promise: { breakdown: CLASES, replacedAfterExpiryCount: 1, reconstructedCount: 0, unmeasurableCount: 0 },
  from: "2026-11-01", to: "2026-11-30", basis: "promise", dateBasis: "promise_window_end", timeZone: "America/La_Paz", asOf: "2026-11-30T15:00:00Z",
  filters: { zoneId: null, serviceLevelId: null, status: null },
  metrics: { numerator: 314, denominator: 382, n: 382, percentage: 82.2, notOnTimeCount: 68, invalidWindowCount: 0, excludedCancellations: { count: 3, reason: "cancelled_before_promise_expiry" }, unreconstructableCancellationCount: 0, rescheduledPromiseCount: 4 },
  firstAttempt: { available: false, reason: "attempt_coverage_incomplete", numerator: 0, denominator: 0, n: 0, percentage: null, onTimeCount: 0, lateCount: 0, deliveredWithoutWindowCount: 0, failedCount: 0, noAttemptYetCount: 0, notReconstructableCount: 0, dateBasis: "promise_window_end", coverage: { from: null, complete: false } },
  empty: false, kpiCode: "delivery_promise_compliance", filtered: false, evaluation: evaluacion(), ruleVersionId: null, ...r,
});
const grupo = (g: Record<string, unknown>) => ({ onTime: 0, late: 0, openOverdue: 0, closedUndelivered: 0, excludedCancellations: 0, denominator: 0, percentage: null, nd: null, ...g });
const TENDENCIA = {
  from: "2026-11-01", to: "2026-11-30", granularity: "week", ruleVersion: "otd-promise-v1", dateBasis: "promise_window_end", timeZone: "America/La_Paz", asOf: "2026-11-30T15:00:00Z", filters: { zoneId: null, serviceLevelId: null, status: null }, unmeasurableCount: 0, nd: null, empty: false,
  total: grupo({ ...CLASES, denominator: 382, percentage: 82.2 }),
  points: [
    { period: "2026-10-26", ...grupo({ onTime: 80, denominator: 90, percentage: 88.9 }) },
    { period: "2026-11-02", ...grupo({ nd: { reason: "no_valid_cohort" } }) },
    { period: "2026-11-09", ...grupo({ onTime: 70, denominator: 90, percentage: 77.8 }) },
  ],
};
const ZONAS = {
  from: "2026-11-01", to: "2026-11-30", by: "zone", ruleVersion: "otd-promise-v1", dateBasis: "promise_window_end", timeZone: "America/La_Paz", asOf: "2026-11-30T15:00:00Z", filters: { zoneId: null, serviceLevelId: null, status: null }, unmeasurableCount: 0, nd: null, empty: false,
  total: grupo({ ...CLASES, denominator: 382, percentage: 82.2 }),
  rows: [
    { key: "2", label: "Norte", ...grupo({ onTime: 109, late: 2, openOverdue: 4, denominator: 115, percentage: 94.8 }) },
    { key: "1", label: "Sur", ...grupo({ onTime: 109, late: 11, openOverdue: 22, denominator: 142, percentage: 76.8 }) },
    { key: null, label: null, ...grupo({ nd: { reason: "no_valid_cohort" } }) },
  ],
};
const NIVELES = {
  ...ZONAS,
  by: "serviceLevel",
  rows: [
    { key: "1", label: "express", ...grupo({ onTime: 314, late: 28, openOverdue: 40, denominator: 382, percentage: 82.2 }) },
    { key: null, label: null, ...grupo({ nd: { reason: "no_valid_cohort" } }) },
  ],
};
const caso = (c: Record<string, unknown>) => ({
  dispatchId: 1024,
  trackingCode: "DSP-2026-00042",
  outcome: "open_overdue",
  status: "out_for_delivery",
  promise: { windowStart: "2026-11-20T14:00:00Z", windowEnd: "2026-11-20T16:00:00Z", source: "approval", requestedBy: null, promiseCount: 2, replacedAfterExpiry: true, reconstructed: false },
  shift: "morning",
  closedAt: null,
  minutesOverdue: 95,
  zoneId: 1,
  zoneName: "Sur",
  serviceLevelId: 1,
  serviceLevelName: "express",
  cancellation: null,
  ...c,
});
const CASOS = {
  from: "2026-11-01", to: "2026-11-30", outcome: null, ruleVersion: "otd-promise-v1", dateBasis: "promise_window_end",
  timeZone: "America/La_Paz", asOf: "2026-11-30T15:00:00Z", filters: { zoneId: null, serviceLevelId: null, status: null },
  data: [
    caso({ dispatchId: 1024, outcome: "open_overdue", status: "out_for_delivery" }),
    caso({ dispatchId: 1025, trackingCode: "DSP-2026-00043", outcome: "late", status: "delivered", closedAt: "2026-11-20T16:20:00Z", minutesOverdue: 20, promise: { windowStart: "2026-11-20T14:00:00Z", windowEnd: "2026-11-20T16:00:00Z", source: "approval", requestedBy: null, promiseCount: 1, replacedAfterExpiry: false, reconstructed: false } }),
    caso({ dispatchId: 1026, trackingCode: "DSP-2026-00044", outcome: "on_time", status: "delivered", closedAt: "2026-11-21T14:30:00Z", minutesOverdue: null, promise: { windowStart: "2026-11-21T14:00:00Z", windowEnd: "2026-11-21T16:00:00Z", source: "approval", requestedBy: null, promiseCount: 1, replacedAfterExpiry: false, reconstructed: false } }),
  ],
  meta: { page: 1, limit: 10, pages: 39, total: 382 },
};

let respuestas: Record<string, unknown>;
let get: ReturnType<typeof vi.fn>;
const pedidos = (ruta: string) => get.mock.calls.filter(([u]) => u === ruta).map(([, c]) => c.params);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-30T15:00:00Z"));
});
afterAll(() => vi.useRealTimers());
beforeEach(() => {
  respuestas = { "/reports/otd": resumen(), "/reports/otd/trend": TENDENCIA, "/reports/otd/breakdown": ZONAS, "/reports/otd/cases": CASOS };
  get = vi.fn(async (ruta: string, config?: { params?: Record<string, unknown> }) => {
    if (ruta === "/reports/otd/breakdown" && config?.params?.by === "serviceLevel") return { data: NIVELES };
    if (ruta === "/reports/otd/cases" && config?.params?.outcome) {
      const outcome = config.params.outcome;
      const data = CASOS.data.filter((entry) => entry.outcome === outcome);
      const total = outcome === "open_overdue" ? 40 : outcome === "late" ? 28 : 314;
      return { data: { ...CASOS, outcome, data, meta: { page: Number(config.params.page), limit: Number(config.params.limit), pages: Math.ceil(total / Number(config.params.limit)), total } } };
    }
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
function abrir(ruta = "/app/reportes/servicio") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <ServicioTablero />
        <Ubicacion />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const tarjeta = () => screen.findByRole("region", { name: /KPI 01 Entrega dentro de promesa/ });
const url = () => screen.getByTestId("ubicacion").textContent ?? "";

describe("reglas de Servicio y promesas (ST-383.3)", () => {
  it("por defecto los últimos 30 días de Bolivia; lo inválido de la URL se ignora", () => {
    expect(reglas.leerFiltrosServicio(new URLSearchParams())).toMatchObject({ desde: "2026-11-01", hasta: "2026-11-30", zona: null, detalle: false, pagina: 1 });
    expect(reglas.leerFiltrosServicio(new URLSearchParams("desde=ayer&zona=0&resultado=perdido&pagina=-1"))).toMatchObject({ desde: "2026-11-01", zona: null, resultado: null, pagina: 1 });
    expect(reglas.paramsOtd(reglas.leerFiltrosServicio(new URLSearchParams("desde=2026-11-10&hasta=2026-11-20&zona=3&nivel=1")))).toEqual({ from: "2026-11-10", to: "2026-11-20", zoneId: 3, serviceLevelId: 1 });
    expect(comunes.problemaPeriodo("2026-11-20", "2026-11-10")).toBe("invertido");
  });

  it("las zonas se ordenan por casos fuera de plazo y volumen; las N/D al final", () => {
    expect(reglas.ordenarZonasPrioritarias(ZONAS.rows as never).map((f: { label: string | null }) => f.label)).toEqual(["Sur", "Norte", null]);
    expect(reglas.opcionesDesdeDesglose([
      { key: "2", label: "Norte" },
      { key: "1", label: "Sur" },
      { key: null, label: null },
      { key: "morning", label: "Mañana" },
    ], "Zona")).toEqual([{ id: 2, nombre: "Norte" }, { id: 1, nombre: "Sur" }]);
    expect(reglas.granularidadPara(30)).toBe("week");
    expect(reglas.granularidadPara(7)).toBe("day");
    expect(reglas.deCadaCien(82.2)).toBe("82 de cada 100 promesas se cumplieron");
    expect(comunes.formatearPorcentaje(null)).toBe("N/D");
  });
});

describe("dashboard Servicio y promesas (ST-383.3)", () => {
  it("carga las opciones de filtros desde desgloses OTD permitidos y no depende de los catálogos de coordinador", async () => {
    abrir();
    await tarjeta();
    await waitFor(() => expect(screen.getByLabelText("Zona").querySelectorAll("option")).toHaveLength(3));
    expect(within(screen.getByLabelText("Zona")).getByRole("option", { name: "Sur" })).toBeTruthy();
    expect(within(screen.getByLabelText("Nivel de servicio")).getByRole("option", { name: "express" })).toBeTruthy();
    expect(pedidos("/reports/otd/breakdown")).toContainEqual({ from: "2026-11-01", to: "2026-11-30", by: "zone" });
    expect(pedidos("/reports/otd/breakdown")).toContainEqual({ from: "2026-11-01", to: "2026-11-30", by: "serviceLevel" });
    expect(get.mock.calls.some(([ruta]) => ruta === "/delivery-zones" || ruta === "/service-levels")).toBe(false);
  });

  it("sin meta aprobada la tarjeta queda Informativa: muestra el valor del back, n y por qué no hay color", async () => {
    abrir();
    const kpi = within(await tarjeta());
    expect(kpi.getByText("82,2 %")).toBeTruthy();
    expect(kpi.getByText("Informativo")).toBeTruthy();
    expect(kpi.getByText("82 de cada 100 promesas se cumplieron")).toBeTruthy();
    expect(kpi.getByText(/314 a tiempo \/ 382 promesas vencidas · n = 382/)).toBeTruthy();
    expect(kpi.getByText(/no hay una meta aprobada/)).toBeTruthy();
    expect(kpi.getByText("Sin meta aprobada")).toBeTruthy();
    expect((await tarjeta()).getAttribute("data-estado")).toBe("informative");
    expect(screen.getByText(/sin meta aprobada/)).toBeTruthy();
    expect(pedidos("/reports/otd")[0]).toEqual({ from: "2026-11-01", to: "2026-11-30", basis: "promise" });
  });

  it("mantiene los totales fuera de plazo como apoyo y conserva un único KPI principal", async () => {
    abrir();
    await tarjeta();
    expect(screen.getByRole("region", { name: /KPI 01 Entrega dentro de promesa/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: /KPI 02/ })).toBeNull();
    expect(screen.getByText("Los 68 casos fuera de plazo")).toBeTruthy();
  });

  it("con regla vigente usa el estado que calcula el back y muestra la meta", async () => {
    respuestas["/reports/otd"] = resumen({ evaluation: evaluacion({ status: "critical", label: "Crítico", reason: null, ruleVersionId: 7, rule: REGLA }) });
    abrir();
    const kpi = await tarjeta();
    expect(kpi.getAttribute("data-estado")).toBe("critical");
    expect(within(kpi).getByText("Crítico")).toBeTruthy();
    expect(within(kpi).getByText(/Cerrar los abiertos vencidos/)).toBeTruthy();
    expect(await screen.findByText(/meta aprobada 90,0 %/)).toBeTruthy();
    // ST-388.4: la regla que decidió el color se ve en texto y se puede abrir.
    expect(within(kpi).getByText("Meta 90,0 % · crítico 80,0 % · regla v7")).toBeTruthy();
    expect(within(kpi).getByRole("link", { name: /Ver reglas KPI/ }).getAttribute("href")).toBe("/app/configuracion/kpis");
    const sur = within(screen.getByRole("table", { name: "OTD por zona" })).getAllByRole("row")[1];
    expect(within(sur).getByText("76,8 %").className).toContain("text-destructive");
  });

  it("N/D nunca es cero: muestra la causa", async () => {
    respuestas["/reports/otd"] = resumen({ nd: { reason: "history_coverage_incomplete" }, metrics: { ...resumen().metrics, percentage: null }, evaluation: evaluacion({ status: "no_data", label: "Sin datos", reason: "value_unavailable" }) });
    abrir();
    const kpi = within(await tarjeta());
    expect(kpi.getByText("N/D")).toBeTruthy();
    expect(kpi.getByText("Sin datos")).toBeTruthy();
  });

  it("una cohorte vacía se presenta como Sin datos y no como cero por ciento", async () => {
    respuestas["/reports/otd"] = resumen({
      nd: { reason: "no_valid_cohort" },
      promise: { ...resumen().promise, breakdown: { onTime: 0, late: 0, openOverdue: 0, closedUndelivered: 0 } },
      metrics: { ...resumen().metrics, numerator: 0, denominator: 0, n: 0, percentage: null, notOnTimeCount: 0 },
      empty: true,
      evaluation: evaluacion({ value: null, sample: 0, status: "no_data", label: "Sin datos", reason: "no_cases" }),
    });
    abrir();
    const kpi = within(await tarjeta());
    expect(kpi.getAllByText("Sin datos").length).toBeGreaterThan(0);
    expect(kpi.queryByText("0,0 %")).toBeNull();
    expect(kpi.getByText(/No hubo casos que medir/)).toBeTruthy();
  });

  it("un corte por nivel no se evalúa contra la meta y lo explica", async () => {
    respuestas["/reports/otd"] = resumen({ filtered: true, evaluation: null });
    abrir("/app/reportes/servicio?nivel=1");
    const kpi = within(await tarjeta());
    expect(kpi.getByText("Sin evaluar")).toBeTruthy();
    expect(kpi.getByText(/no es el indicador/)).toBeTruthy();
    expect(pedidos("/reports/otd")[0]).toMatchObject({ serviceLevelId: 1 });
  });

  it("los filtros van a la URL y a todas las consultas; el período cambia la granularidad", async () => {
    const user = userEvent.setup();
    abrir();
    await tarjeta();
    await user.selectOptions(screen.getByLabelText("Zona"), "1");
    await waitFor(() => expect(pedidos("/reports/otd").at(-1)).toMatchObject({ zoneId: 1 }));
    expect(pedidos("/reports/otd/trend").at(-1)).toMatchObject({ zoneId: 1, granularity: "week" });
    expect(pedidos("/reports/otd/breakdown").at(-1)).toMatchObject({ zoneId: 1, by: "zone" });
    await user.selectOptions(screen.getByLabelText("Período"), "7");
    await waitFor(() => expect(pedidos("/reports/otd/trend").at(-1)).toMatchObject({ from: "2026-11-24", to: "2026-11-30", granularity: "day" }));
    expect(url()).toContain("zona=1");
  });

  it("presenta error y permite reintentar la tendencia cuando falla su endpoint", async () => {
    const user = userEvent.setup();
    respuestas["/reports/otd/trend"] = new Error("servicio temporalmente no disponible");
    abrir();
    expect(await screen.findByText("No pudimos cargar la tendencia del OTD")).toBeTruthy();
    const antes = pedidos("/reports/otd/trend").length;
    await user.click(screen.getByRole("button", { name: "Reintentar ahora" }));
    await waitFor(() => expect(pedidos("/reports/otd/trend").length).toBeGreaterThan(antes));
  });

  it("muestra el error del desglose por zona en vez de dejar el panel cargando", async () => {
    respuestas["/reports/otd/breakdown"] = new Error("sin permisos");
    abrir();
    expect(await screen.findByText("No pudimos cargar el desglose por zona")).toBeTruthy();
  });

  it("«Ver abiertos vencidos» abre los casos de ese resultado con enlace al despacho", async () => {
    const user = userEvent.setup();
    abrir();
    await tarjeta();
    await user.click(screen.getByRole("button", { name: "Ver abiertos vencidos" }));
    const tabla = within(await screen.findByRole("table", { name: "Casos del OTD" }));
    expect(pedidos("/reports/otd/cases").at(-1)).toMatchObject({ outcome: "open_overdue", page: 1, limit: 10 });
    expect(tabla.getByRole("link", { name: "DSP-2026-00042" }).getAttribute("href")).toBe("/app/despachos/1024");
    expect(tabla.getByText(/cuenta la original/)).toBeTruthy();
    expect(tabla.getByText("1 h 35 min")).toBeTruthy();
    expect(url()).toContain("detalle=1");
  });

  it("permite abrir un caso tardío y navegar a su despacho", async () => {
    const user = userEvent.setup();
    abrir();
    await tarjeta();
    await user.click(screen.getByRole("button", { name: "Ver entregas tardías" }));
    const tabla = within(await screen.findByRole("table", { name: "Casos del OTD" }));
    expect(tabla.getByText("Tardía")).toBeTruthy();
    expect(tabla.getByRole("link", { name: "DSP-2026-00043" }).getAttribute("href")).toBe("/app/despachos/1025");
    expect(tabla.getByText("20 min")).toBeTruthy();
  });

  it("permite consultar un caso puntual desde el detalle general", async () => {
    const user = userEvent.setup();
    abrir();
    await tarjeta();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await screen.findByRole("table", { name: "Casos del OTD" });
    await user.selectOptions(screen.getByLabelText("Resultado"), "on_time");
    const tabla = within(await screen.findByRole("table", { name: "Casos del OTD" }));
    expect(tabla.getByText("A tiempo")).toBeTruthy();
    expect(tabla.getByRole("link", { name: "DSP-2026-00044" }).getAttribute("href")).toBe("/app/despachos/1026");
  });

  it("el período invertido no consulta; un 403 se explica sin datos", async () => {
    abrir("/app/reportes/servicio?desde=2026-11-20&hasta=2026-11-10");
    expect((await screen.findByRole("alert")).textContent).toMatch(/no puede ser posterior/);
    expect(pedidos("/reports/otd")).toHaveLength(0);
    cleanup();
    const config = { url: "/reports/otd", headers: new AxiosHeaders() };
    respuestas["/reports/otd"] = new AxiosError("x", "ERR_BAD_REQUEST", config, {}, { status: 403, statusText: "", data: { statusCode: 403, error: "INSUFFICIENT_PERMISSIONS", message: "x" }, headers: {}, config });
    abrir();
    expect(await screen.findByText(/Tu rol no tiene acceso/)).toBeTruthy();
  });
});
