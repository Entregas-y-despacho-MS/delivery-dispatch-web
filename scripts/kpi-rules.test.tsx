// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { boliviaToday } from "@/domains/kpi-rules";
import { ROLES } from "@/config/roles";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const { default: api } = await import("@/shared/lib/axios");
const { KpiRulesScreen } = await import("@/domains/kpi-rules");
const { navigationForRole } = await import("@/config/navigation");

const KPI_DEFINITIONS = [
  { code: "delivery_promise_compliance", name: "Promesas de entrega cumplidas", betterDirection: "higher", unit: "percent" },
  { code: "route_cutoff_coverage", name: "Despachos con ruta confirmada al corte", betterDirection: "higher", unit: "percent" },
  { code: "execution_incident_rate", name: "Despachos ejecutados con incidencia", betterDirection: "lower", unit: "percent" },
  { code: "vehicle_breakdown_rate", name: "Averías mecánicas por 100 jornadas-vehículo", betterDirection: "lower", unit: "per_100_vehicle_days" },
  { code: "driver_attributable_delay_rate", name: "Retrasos atribuibles al repartidor", betterDirection: "lower", unit: "percent" },
  { code: "pickup_appointment_compliance", name: "Citas de recojo cumplidas", betterDirection: "higher", unit: "percent" },
  { code: "rma_receipt_median_days", name: "Mediana de días hasta la recepción de un RMA", betterDirection: "lower", unit: "days" },
] as const;

const CURRENT_RULE = {
  ruleVersionId: 12,
  deliveryZoneId: null,
  targetValue: 95,
  criticalValue: 80,
  minSample: 5,
  evaluationWindowDays: 14,
  alertCountThreshold: null,
  alertWindowDays: null,
  changeReason: "Regla vigente para las pruebas",
  exceptionJustification: null,
  validFrom: "2026-11-15",
  validTo: null,
};
const PREVIOUS_RULE = {
  ...CURRENT_RULE,
  ruleVersionId: 11,
  targetValue: 90,
  criticalValue: 70,
  changeReason: "Meta aprobada previamente",
  validFrom: "2026-11-01",
  validTo: "2026-11-15",
};

let activeRule = CURRENT_RULE;

const RULES_RESPONSE = {
  day: "2026-11-30",
  zoneId: null,
  items: KPI_DEFINITIONS.map((item) => ({ ...item, rule: null })),
};

const HISTORY_RESPONSE = {
  code: "delivery_promise_compliance",
  entries: [{
    rule: CURRENT_RULE,
    previous: PREVIOUS_RULE,
    previousVersionId: PREVIOUS_RULE.ruleVersionId,
    createdBy: { id: 14, username: "sergio.mendoza" },
    createdAt: "2026-11-15T14:00:00.000Z",
    closedBy: { id: 18, username: "admin.dispatch" },
    closedAt: "2026-11-20T15:30:00.000Z",
    closeReason: "Se reemplazó por una versión posterior",
  }],
};

let permissionsData: { canEditAll: boolean; kpiCodes: string[] };
let getRequest: ReturnType<typeof vi.fn>;
let postRequest: ReturnType<typeof vi.fn>;

function responseFor(url: string) {
  if (url === "/kpi-rules") {
    return {
      ...RULES_RESPONSE,
      items: KPI_DEFINITIONS.map((item, index) => ({ ...item, rule: index === 0 ? activeRule : null })),
    };
  }
  if (url === "/kpi-rules/my-permissions") return permissionsData;
  if (url.endsWith("/history")) return HISTORY_RESPONSE;
  if (url === "/delivery-zones") {
    return {
      data: [{ id: 7, code: "CENTRO", name: "Centro", estimatedTimeMin: 45, createdAt: "2026-01-01T00:00:00.000Z" }],
      meta: { page: 1, limit: 100, pages: 1, total: 1 },
    };
  }
  throw new Error(`Ruta API inesperada en la prueba: ${url}`);
}

beforeEach(() => {
  permissionsData = { canEditAll: false, kpiCodes: [] };
  activeRule = CURRENT_RULE;
  getRequest = vi.fn(async (url: string) => ({ data: responseFor(url) }));
  postRequest = vi.fn(async (_url: string, payload: object) => {
    activeRule = { ...CURRENT_RULE, ...(payload as Partial<typeof CURRENT_RULE>), ruleVersionId: 13 };
    return { data: activeRule };
  });
  vi.spyOn(api, "get").mockImplementation(getRequest as never);
  vi.spyOn(api, "post").mockImplementation(postRequest as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  toast.success.mockClear();
  toast.error.mockClear();
  toast.info.mockClear();
});

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/app/configuracion/kpis"]}>
        <KpiRulesScreen />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ES-411 — Configuración KPI", () => {
  it("consulta los siete KPI y mantiene la pantalla en solo lectura sin permiso de edición", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Reglas de los siete KPI" })).toBeTruthy();
    for (const item of KPI_DEFINITIONS) {
      expect(screen.getByRole("heading", { name: item.name })).toBeTruthy();
    }
    expect(screen.getByText("95 %")).toBeTruthy();
    expect(screen.getAllByText("No hay una regla vigente en este ámbito y fecha.")).toHaveLength(6);
    expect(screen.getAllByText(/tu usuario no tiene permiso/)).toHaveLength(7);
    for (const label of ["En meta", "Alerta", "Crítico", "Sin datos", "Informativo"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.queryByRole("button", { name: /Editar regla de/ })).toBeNull();
    expect(getRequest).toHaveBeenCalledWith("/kpi-rules", expect.objectContaining({ params: expect.objectContaining({ date: boliviaToday() }) }));
  });

  it("permite guardar una nueva versión solo para el KPI autorizado y actualiza la lectura persistida", async () => {
    permissionsData = { canEditAll: false, kpiCodes: ["delivery_promise_compliance"] };
    const user = userEvent.setup();
    renderPage();

    const editButton = await screen.findByRole("button", { name: "Editar regla de Promesas de entrega cumplidas" });
    expect(screen.queryByRole("button", { name: "Editar regla de Despachos con ruta confirmada al corte" })).toBeNull();
    await user.click(editButton);

    expect(await screen.findByRole("heading", { name: "Nueva versión de Promesas de entrega cumplidas" })).toBeTruthy();
    const reason = screen.getByLabelText("Motivo del cambio");
    await user.type(reason, "Ajuste aprobado por operaciones");
    const saveButton = screen.getByRole("button", { name: "Guardar nueva versión" });
    await waitFor(() => expect(saveButton.hasAttribute("disabled")).toBe(false));
    const rulesReadsBeforeSave = getRequest.mock.calls.filter(([url]) => url === "/kpi-rules").length;
    await user.click(saveButton);

    await waitFor(() => expect(postRequest).toHaveBeenCalled());
    const [url, payload] = postRequest.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe("/kpi-rules/delivery_promise_compliance/versions");
    expect(payload).toEqual({
      deliveryZoneId: null,
      targetValue: 95,
      criticalValue: 80,
      minSample: 5,
      evaluationWindowDays: 14,
      alertCountThreshold: null,
      alertWindowDays: null,
      changeReason: "Ajuste aprobado por operaciones",
      validFrom: boliviaToday(),
    });
    expect("betterDirection" in payload).toBe(false);
    expect("unit" in payload).toBe(false);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Nueva versión de la regla guardada."));
    expect(await screen.findByText("Versión 13")).toBeTruthy();
    await waitFor(() => expect(getRequest.mock.calls.filter(([requestUrl]) => requestUrl === "/kpi-rules").length).toBeGreaterThan(rulesReadsBeforeSave));
    expect(screen.queryByRole("button", { name: "Guardar nueva versión" })).toBeNull();
  });

  it("muestra autor y motivo de cierre en el historial y permite releerlo", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole("heading", { name: "Reglas de los siete KPI" });
    await user.click(screen.getByRole("button", { name: "Ver historial de Promesas de entrega cumplidas" }));

    expect(await screen.findByText(/Configurada por sergio\.mendoza/)).toBeTruthy();
    expect(screen.getByText(/Se reemplazó por una versión posterior/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Regla anterior · versión #11" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Nueva regla · versión #12" })).toBeTruthy();
    expect(screen.getByText("90 %")).toBeTruthy();
    expect(screen.getByText("Meta aprobada previamente")).toBeTruthy();
    expect(getRequest).toHaveBeenCalledWith(
      "/kpi-rules/delivery_promise_compliance/history",
      expect.objectContaining({ params: undefined }),
    );
  });

  it("bloquea la edición al consultar una fecha pasada", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Reglas de los siete KPI" });
    fireEvent.change(screen.getByLabelText("Reglas vigentes para la fecha"), { target: { value: "2020-01-01" } });

    expect(await screen.findByText("Consulta histórica en modo de solo lectura")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Promesas de entrega cumplidas" })).toBeTruthy();
    expect(screen.getAllByText(/Vista histórica de solo lectura/)).toHaveLength(7);
    expect(screen.queryByRole("button", { name: /Editar regla de/ })).toBeNull();
  });
});

describe("navegación para ES-411", () => {
  it("ofrece la ruta a coordinadores, supervisores y administradores, y la oculta al repartidor", () => {
    const linksFor = (roleId: number) => navigationForRole(roleId).flatMap((group) => group.items);
    const href = "/app/configuracion/kpis";

    expect(linksFor(ROLES.COORDINADOR).some((item) => item.href === href)).toBe(true);
    expect(linksFor(ROLES.SUPERVISOR).some((item) => item.href === href)).toBe(true);
    expect(linksFor(ROLES.ADMIN).some((item) => item.href === href)).toBe(true);
    expect(linksFor(ROLES.REPARTIDOR).some((item) => item.href === href)).toBe(false);
  });
});
