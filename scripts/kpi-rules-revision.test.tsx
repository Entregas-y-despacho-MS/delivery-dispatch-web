// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const { default: api } = await import("@/shared/lib/axios");
const { KpiRulesScreen } = await import("@/domains/kpi-rules");

const HOY = "2026-11-30";
const KPI = "Promesas de entrega cumplidas";

const KPI_DEFINITIONS = [
  { code: "delivery_promise_compliance", name: KPI, betterDirection: "higher", unit: "percent" },
  { code: "route_cutoff_coverage", name: "Despachos con ruta confirmada al corte", betterDirection: "higher", unit: "percent" },
  { code: "execution_incident_rate", name: "Despachos ejecutados con incidencia", betterDirection: "lower", unit: "percent" },
  { code: "vehicle_breakdown_rate", name: "Averías mecánicas por 100 jornadas-vehículo", betterDirection: "lower", unit: "per_100_vehicle_days" },
  { code: "driver_attributable_delay_rate", name: "Retrasos atribuibles al repartidor", betterDirection: "lower", unit: "percent" },
  { code: "pickup_appointment_compliance", name: "Citas de recojo cumplidas", betterDirection: "higher", unit: "percent" },
  { code: "rma_receipt_median_days", name: "Mediana de días hasta la recepción de un RMA", betterDirection: "lower", unit: "days" },
] as const;

const REGLA_ABIERTA = {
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
  validTo: null as string | null,
};

let reglaActual: typeof REGLA_ABIERTA | null;
let permisos: { canEditAll: boolean; kpiCodes: string[] };
let respuestaRetiro: () => Promise<unknown>;
let post: ReturnType<typeof vi.fn>;

function responseFor(url: string) {
  if (url === "/kpi-rules") {
    return { day: HOY, zoneId: null, items: KPI_DEFINITIONS.map((item, i) => ({ ...item, rule: i === 0 ? reglaActual : null })) };
  }
  if (url === "/kpi-rules/my-permissions") return permisos;
  if (url.endsWith("/history")) return { code: "delivery_promise_compliance", entries: [] };
  if (url === "/delivery-zones") return { data: [], meta: { page: 1, limit: 100, pages: 1, total: 0 } };
  throw new Error(`Ruta API inesperada en la prueba: ${url}`);
}

function errorApi(status: number, code: string) {
  const config = { url: "/kpi-rules/delivery_promise_compliance/retire", headers: new AxiosHeaders() };
  return new AxiosError("x", "ERR_BAD_REQUEST", config, {}, { status, statusText: "", data: { statusCode: status, error: code, message: "x" }, headers: {}, config });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${HOY}T12:00:00-04:00`));
  reglaActual = { ...REGLA_ABIERTA };
  permisos = { canEditAll: true, kpiCodes: [] };
  respuestaRetiro = async () => {
    reglaActual = null;
    return { data: { code: "delivery_promise_compliance", deliveryZoneId: null, ruleVersionId: 12, validTo: HOY } };
  };
  post = vi.fn(async (url: string) => {
    if (url.endsWith("/retire")) return respuestaRetiro();
    throw new Error(`POST inesperado: ${url}`);
  });
  vi.spyOn(api, "get").mockImplementation((async (url: string) => ({ data: responseFor(url) })) as never);
  vi.spyOn(api, "post").mockImplementation(post as never);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  toast.success.mockClear();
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

async function abrirRetiro(user: ReturnType<typeof userEvent.setup>) {
  renderPage();
  await user.click(await screen.findByRole("button", { name: `Retirar regla de ${KPI}` }));
  return screen.getByRole("form", { name: `Retirar regla de ${KPI}` });
}

describe("ST-388.4 (ES-412) — revisión de Configuración KPI", () => {
  it("el botón de historial tiene nombre accesible aunque en celular solo muestre el ícono", async () => {
    const user = userEvent.setup();
    renderPage();

    const boton = await screen.findByRole("button", { name: `Ver historial de ${KPI}` });
    expect(boton.getAttribute("aria-expanded")).toBe("false");
    await user.click(boton);
    expect(screen.getByRole("button", { name: `Ocultar historial de ${KPI}` }).getAttribute("aria-expanded")).toBe("true");
  });

  it("los errores de campo no se anuncian como alerta en cada tecla; quedan enlazados al campo", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: `Editar regla de ${KPI}` }));
    const meta = screen.getByLabelText("Meta");
    await user.clear(meta);

    await waitFor(() => expect(meta.getAttribute("aria-invalid")).toBe("true"));
    const errorId = meta.getAttribute("aria-describedby");
    expect(errorId).toMatch(/-error$/);
    expect(document.getElementById(errorId!)?.textContent).not.toBe("");
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
  });

  it("un KPI sin regla se marca Informativo con el mismo estilo de la leyenda", async () => {
    renderPage();

    const card = (await screen.findByRole("heading", { name: "Citas de recojo cumplidas" })).closest("article")!;
    const etiqueta = within(card as HTMLElement).getByText("Informativo");
    expect(etiqueta.className).toContain("bg-blue-700");
    expect(etiqueta.className).toContain("text-white");
  });

  it("retira la regla abierta con fecha y motivo; el KPI queda Informativo", async () => {
    const user = userEvent.setup();
    const form = await abrirRetiro(user);

    expect(within(form).getByText(/Ámbito: Global · versión 12/)).toBeTruthy();
    expect((within(form).getByLabelText("Deja de regir desde") as HTMLInputElement).value).toBe(HOY);

    await user.click(within(form).getByRole("button", { name: "Retirar regla" }));
    expect(await within(form).findByText("Escribe por qué se retira la regla.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();

    await user.type(within(form).getByLabelText("Motivo del retiro"), "  La meta ya no aplica este trimestre  ");
    await user.click(within(form).getByRole("button", { name: "Retirar regla" }));

    await waitFor(() => expect(post).toHaveBeenCalledWith(
      "/kpi-rules/delivery_promise_compliance/retire",
      { deliveryZoneId: null, validTo: HOY, reason: "La meta ya no aplica este trimestre" },
      expect.objectContaining({ skipErrorToast: true }),
    ));
    expect(toast.success).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("form", { name: `Retirar regla de ${KPI}` })).toBeNull());
    const card = screen.getByRole("heading", { name: KPI }).closest("article") as HTMLElement;
    expect(await within(card).findByText("Informativo")).toBeTruthy();
  });

  it("no deja retirar en una fecha pasada", async () => {
    const user = userEvent.setup();
    const form = await abrirRetiro(user);

    const fecha = within(form).getByLabelText("Deja de regir desde");
    await user.clear(fecha);
    await user.type(fecha, "2026-11-20");
    await user.type(within(form).getByLabelText("Motivo del retiro"), "Prueba");
    await user.click(within(form).getByRole("button", { name: "Retirar regla" }));

    expect(await within(form).findByText("No se puede retirar una regla en una fecha pasada.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("si otra persona ya cerró la regla, lo explica y mantiene el formulario", async () => {
    respuestaRetiro = async () => { throw errorApi(404, "KPI_RULE_NOT_FOUND"); };
    const user = userEvent.setup();
    const form = await abrirRetiro(user);

    await user.type(within(form).getByLabelText("Motivo del retiro"), "Cambio de política");
    await user.click(within(form).getByRole("button", { name: "Retirar regla" }));

    const alerta = await within(form).findByRole("alert");
    expect(alerta.textContent).toContain("Esta regla ya no está abierta");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("no ofrece retirar sin permiso, ni una regla que ya tiene fecha de fin", async () => {
    permisos = { canEditAll: false, kpiCodes: [] };
    renderPage();
    await screen.findByRole("heading", { name: KPI });
    expect(screen.queryByRole("button", { name: `Retirar regla de ${KPI}` })).toBeNull();
    cleanup();

    permisos = { canEditAll: true, kpiCodes: [] };
    reglaActual = { ...REGLA_ABIERTA, validTo: "2026-12-31" };
    renderPage();
    expect(await screen.findByRole("button", { name: `Editar regla de ${KPI}` })).toBeTruthy();
    expect(screen.queryByRole("button", { name: `Retirar regla de ${KPI}` })).toBeNull();
  });
});
