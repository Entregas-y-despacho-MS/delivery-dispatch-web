// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
const { default: api } = await import("@/shared/lib/axios");
const { CalidadTablero } = await import("@/domains/indicadores");
const { PORTAL_ROUTES } = await import("@/config/portal-routes");
const { ROLES, hasRole } = await import("@/config/roles");
// oxlint-disable-next-line no-restricted-imports -- las pruebas revisan las reglas directamente.
const reglas = await import("@/domains/indicadores/calidad.reglas");
// oxlint-disable-next-line no-restricted-imports -- la prueba comprueba etiquetas históricas y desconocidas.
const etiquetas = await import("@/domains/indicadores/calidad.etiquetas");

const REGLA = { ruleVersionId: 9, deliveryZoneId: null, targetValue: 5, criticalValue: 10, minSample: 30, evaluationWindowDays: 30, alertCountThreshold: null, alertWindowDays: null, changeReason: "x", exceptionJustification: null, validFrom: "2026-11-01", validTo: null };
const evaluacion = (e: Record<string, unknown> = {}) => ({
  code: "execution_incident_rate", betterDirection: "lower", day: "2026-11-30", zoneId: null, value: 8.3, sample: 348,
  status: "informative", label: "Informativo", reason: "no_rule", detail: null, ruleVersionId: null, rule: null, ...e,
});
const conteo = (key: string, eventCount: number, dispatchCount: number) => ({ key, eventCount, dispatchCount });
const reporte = (r: Record<string, unknown> = {}) => ({
  period: { from: "2026-11-01", to: "2026-11-30", timeZone: "America/La_Paz" },
  filters: { zoneId: null, causalClass: null, severity: null, countsAsAttempt: null },
  kpi: { code: "execution_incident_rate", formula: "x", unit: "percent", numerator: 29, denominator: 348, n: 348, value: 8.3, available: true, reason: null, dateBasis: "execution_started_at" },
  evaluation: evaluacion(),
  summary: {
    startedDispatchCount: 348, affectedDispatchCount: 29, eventCount: 33,
    byCause: [conteo("customer", 11, 10), conteo("dispatch", 8, 8), conteo("vehicle", 6, 5), conteo("product", 4, 4), conteo("other", 4, 4)],
    bySeverity: [conteo("low", 20, 18), conteo("high", 13, 12)],
    countingAsAttempt: { eventCount: 15, dispatchCount: 14 }, notCountingAsAttempt: { eventCount: 18, dispatchCount: 17 },
    reconstructedEventCount: 2, confirmedByVehicleFailureEventCount: 6, unattributedEventCount: 4,
  },
  events: {
    data: [{ dispatchIncidentId: "i-1", dispatchId: 1319, occurredAt: "2026-11-20T15:00:00Z", executionStartedAt: "2026-11-20T13:00:00Z", reasonCode: "VEHICLE_BREAKDOWN", causalClass: "vehicle", confirmedByVehicleFailure: true, severity: "high", countsAsAttempt: true, reconstructed: false }],
    meta: { page: 1, limit: 10, pages: 4, total: 33 },
  },
  sources: ["dispatch_incidents"],
  ...r,
});

let respuesta: unknown;
let get: ReturnType<typeof vi.fn>;
const principales = () => get.mock.calls.map(([, c]) => c.params).filter((p) => p.limit === 10);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-30T15:00:00Z"));
});
afterAll(() => vi.useRealTimers());
beforeEach(() => {
  respuesta = reporte();
  get = vi.fn(async () => ({ data: respuesta }));
  vi.spyOn(api, "get").mockImplementation(get as never);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Ubicacion() {
  return <output data-testid="ubicacion">{useLocation().search}</output>;
}
function abrir(ruta = "/app/reportes/calidad", opciones: { errorZonas?: unknown; cargandoZonas?: boolean; onReintentarZonas?: () => void } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <CalidadTablero zonas={[{ id: 1, nombre: "Sur" }]} {...opciones} />
        <Ubicacion />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const tarjeta = () => screen.findByRole("region", { name: /KPI 03 Despachos con incidencia/ });

describe("reglas de Calidad (ST-385.3)", () => {
  it("parte el período en tramos que terminan hoy, sin pasar de 8", () => {
    const tramos = reglas.tramosDelPeriodo("2026-11-01", "2026-11-30");
    expect(tramos.length).toBeLessThanOrEqual(8);
    expect(tramos[0].desde).toBe("2026-11-01");
    expect(tramos.at(-1)?.hasta).toBe("2026-11-30");
    expect(reglas.tramosDelPeriodo("2026-11-28", "2026-11-30")).toEqual([
      { desde: "2026-11-28", hasta: "2026-11-28" }, { desde: "2026-11-29", hasta: "2026-11-29" }, { desde: "2026-11-30", hasta: "2026-11-30" },
    ]);
  });

  it("filtros de la URL, frase y causa principal", () => {
    const f = reglas.leerFiltrosCalidad(new URLSearchParams("zona=1&causa=vehicle&gravedad=high&intento=si&orden=asc&pagina=2"));
    expect(reglas.paramsCalidad(f)).toEqual({ from: "2026-11-01", to: "2026-11-30", page: 2, limit: 10, order: "asc", zoneId: 1, causalClass: "vehicle", severity: "high", countsAsAttempt: true });
    expect(reglas.leerFiltrosCalidad(new URLSearchParams("causa=marciano"))).toMatchObject({ causa: null });
    expect(reglas.leerFiltrosCalidad(new URLSearchParams("causa=constructor&gravedad=toString"))).toMatchObject({ causa: null, gravedad: null });
    expect(reglas.fraseCalidad(29, 348)).toBe("29 de 348 despachos iniciados registraron incidencias");
    expect(etiquetas.etiquetaMotivoIncidencia("INC-CUST-ABSENT")).toBe("Cliente ausente");
    expect(etiquetas.etiquetaMotivoIncidencia("NEW_REASON_CODE")).toBe("New reason code");
    expect(reglas.causaPrincipal(reporte().summary.byCause as never)).toBe("customer");
  });

  it("mantiene los motivos desconocidos como texto inerte", () => {
    expect(etiquetas.etiquetaMotivoIncidencia("<img src=x onerror=alert(1)>")).toBe("<img src=x onerror=alert(1)>");
  });

  it("mantiene el acceso del dashboard limitado a los roles permitidos y root", () => {
    expect(PORTAL_ROUTES.calidad.roles).toEqual([ROLES.COORDINADOR, ROLES.SUPERVISOR]);
    expect(hasRole(ROLES.ROOT, PORTAL_ROUTES.calidad.roles)).toBe(true);
    expect(hasRole(ROLES.ADMIN, PORTAL_ROUTES.calidad.roles)).toBe(false);
  });
});

describe("dashboard Calidad (ST-385.3)", () => {
  it("la tarjeta cuenta despachos únicos con n; sin meta queda Informativa", async () => {
    abrir();
    const kpi = await tarjeta();
    expect(kpi.getAttribute("data-estado")).toBe("informative");
    expect(within(kpi).getByText("8,3 %")).toBeTruthy();
    expect(within(kpi).getByText("29 de 348 despachos iniciados registraron incidencias")).toBeTruthy();
    expect(within(kpi).getByText(/Despachos afectados: 29 · iniciados: 348 · eventos: 33 · n = 348/)).toBeTruthy();
    expect(within(kpi).getByRole("img", { name: /Tendencia de la tasa de despachos afectados.*más antiguo a más reciente/ })).toBeTruthy();
    expect(screen.getByText(/El período se determina por el inicio de ejecución.*America\/La_Paz/)).toBeTruthy();
    expect(screen.getByText(/no se suman como si fueran pedidos diferentes/)).toBeTruthy();
  });

  it("con regla vigente usa el estado del back y sugiere atacar la causa principal", async () => {
    respuesta = reporte({ evaluation: evaluacion({ status: "warning", label: "Alerta", reason: null, ruleVersionId: 9, rule: REGLA }) });
    abrir();
    const kpi = await tarjeta();
    expect(kpi.getAttribute("data-estado")).toBe("warning");
    expect(within(kpi).getByText(/Atacar la causa principal: cliente/)).toBeTruthy();
  });

  it("las barras muestran eventos por causa y gravedad; elegir una causa filtra todo", async () => {
    const user = userEvent.setup();
    abrir();
    await tarjeta();
    const causas = within(screen.getByRole("group", { name: "Eventos por causa" }));
    expect(causas.getByRole("meter", { name: "Cliente" }).getAttribute("aria-valuenow")).toBe("11");
    expect(causas.getByRole("meter", { name: "Cliente" }).getAttribute("aria-valuetext")).toBe("11 eventos");
    expect(screen.getByRole("group", { name: "Eventos por causa" })).toBeTruthy();
    const gravedades = within(screen.getByRole("group", { name: "Eventos por gravedad" }));
    expect(gravedades.getByRole("meter", { name: "Gravedad alta" }).getAttribute("aria-valuenow")).toBe("13");
    expect(gravedades.getByRole("meter", { name: "Gravedad alta" }).getAttribute("aria-valuetext")).toBe("13 eventos");
    expect(screen.getByRole("columnheader", { name: "Motivo" }).getAttribute("scope")).toBe("col");
    expect(screen.getByRole("columnheader", { name: "Momento" }).getAttribute("aria-sort")).toBe("descending");
    expect(screen.getByRole("button", { name: /Ordenar por momento: más antiguas primero/ })).toBeTruthy();
    await user.click(causas.getAllByRole("button", { name: "Ver casos" })[2]);
    await waitFor(() => expect(principales().at(-1)).toMatchObject({ causalClass: "vehicle", page: 1 }));
    expect(screen.getByTestId("ubicacion").textContent).toContain("causa=vehicle");
    expect(within(await tarjeta()).getByText("Sin evaluar")).toBeTruthy();
  });

  it("N/D nunca es cero y los eventos abren su despacho con el contexto filtrado", async () => {
    respuesta = reporte({ kpi: { ...reporte().kpi, value: null, available: false, reason: "execution_start_not_recorded" } });
    abrir("/app/reportes/calidad?desde=2026-11-01&hasta=2026-11-30&zona=1&causa=vehicle&gravedad=high&orden=asc&pagina=2");
    const kpi = within(await tarjeta());
    expect(kpi.getByText("N/D")).toBeTruthy();
    expect(kpi.getByText(/No hay suficientes puntos para dibujar la tendencia/)).toBeTruthy();
    const eventos = within(screen.getByRole("table", { name: "Eventos de incidencia" }));
    const href = eventos.getByRole("link", { name: "#1319" }).getAttribute("href");
    expect(href).toContain("/app/despachos/1319?returnTo=");
    expect(new URLSearchParams(href?.split("?")[1]).get("returnTo")).toBe("/app/reportes/calidad?desde=2026-11-01&hasta=2026-11-30&zona=1&causa=vehicle&gravedad=high&orden=asc&pagina=2");
    expect(eventos.getByText("Intento fallido")).toBeTruthy();
    expect(eventos.getByText("Avería del vehículo")).toBeTruthy();
  });

  it("explica el fallo del catálogo de zonas, bloquea el filtro y permite reintentar", async () => {
    const user = userEvent.setup();
    const reintentar = vi.fn();
    abrir("/app/reportes/calidad", { errorZonas: new Error("catalog unavailable"), onReintentarZonas: reintentar });
    expect(screen.getByText(/este filtro está deshabilitado.*zona aplicada.*se conserva/)).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Zona" }).hasAttribute("disabled")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Reintentar ahora" }));
    expect(reintentar).toHaveBeenCalledOnce();
  });

  it("muestra un código de motivo no confiable como texto, sin crear nodos HTML", async () => {
    const codigo = "<img src=x onerror=alert(1)>";
    const base = reporte();
    respuesta = reporte({ events: { ...base.events, data: [{ ...base.events.data[0], reasonCode: codigo }] } });
    abrir();
    await tarjeta();
    expect(screen.getByText(codigo, { exact: true })).toBeTruthy();
    expect(document.querySelector("img[src='x']")).toBeNull();
  });

  it("la tendencia pide el mismo endpoint por tramos sin eventos", async () => {
    abrir();
    await tarjeta();
    await waitFor(() => expect(get.mock.calls.filter(([, c]) => c.params.limit === 1).length).toBeGreaterThan(1));
    const tramos = get.mock.calls.filter(([, c]) => c.params.limit === 1).map(([, c]) => c.params);
    expect(tramos[0].from).toBe("2026-11-01");
    expect(tramos.at(-1)?.to).toBe("2026-11-30");
  });
});
