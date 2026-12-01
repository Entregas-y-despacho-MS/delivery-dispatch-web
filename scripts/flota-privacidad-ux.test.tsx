// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ROLES } from "@/config/roles";
// oxlint-disable-next-line no-restricted-imports -- fixture DTOs para las respuestas del API de ST-386.4.
import type {
  DelayCase,
  DriverDelayReport,
  DriverDelayRow,
  FleetFailureEvent,
  FleetFailureReport,
  FleetVehicle,
  KpiEvaluation,
  PaginatedResponse,
} from "@/domains/reportes/types/fleet-exposure.types";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { default: api } = await import("@/shared/lib/axios");
const { useAuthStore } = await import("@/shared/store/use-auth-store");
const { navigationForRole } = await import("@/config/navigation");
// oxlint-disable-next-line no-restricted-imports -- la prueba integra la página completa.
const { default: FlotaRendimientoPage } = await import("@/pages/dashboard/flota-rendimiento-page");
// oxlint-disable-next-line no-restricted-imports -- prueba directa de la exportación.
const { fleetExposureCsv } = await import("@/domains/reportes/fleet-exposure.export");

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
Object.assign(HTMLElement.prototype, {
  hasPointerCapture: () => false,
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
  scrollIntoView: () => undefined,
});

const FROM = "2026-11-23";
const TO = "2026-11-29";

const evaluation = (o: Partial<KpiEvaluation> = {}): KpiEvaluation => ({
  status: "on_target", label: "En meta", reason: null, detail: null, sample: 20, ...o,
});

// Sin jornadas: el back manda N/D con el código en `nd` y `evaluation.detail`.
const averias: FleetFailureReport = {
  ruleVersion: "fleet-failures-v1", from: FROM, to: TO, unit: "per_100_vehicle_days",
  value: null, nd: "no_operating_days", failures: 0, vehicleDays: 0, vehicles: 0, reconstructedDays: 0,
  leftOut: { accidents: 0, routineMaintenance: 0, voided: 0, outsideOperation: 0 },
  evaluation: evaluation({ status: "no_data", label: "Sin datos", reason: "value_unavailable", detail: "no_operating_days", sample: 0 }),
  trend: [],
};

const retrasos: DriverDelayReport = {
  ruleVersion: "driver-delays-v1", asOf: "2026-11-30T12:00:00.000Z", from: FROM, to: TO, unit: "percentage",
  value: 10, nd: null, opportunities: 40, late: 6, attributable: 4, unattributed: 2,
  evaluation: evaluation({ status: "informative", label: "Informativo", reason: "no_rule", sample: 40 }),
  byCause: { driver_controllable: 4, impossible_route: 0, vehicle_failure: 0, customer_change: 0, force_majeure: 0, other_external: 0, unattributed: 2 },
  notExecutable: 0, withoutClosingTime: 0,
  trend: [{ period: FROM, opportunities: 40, late: 6, attributable: 4, unattributed: 2, value: 10 }],
};

const vehiculo: FleetVehicle = {
  vehicleId: 42, plate: "MOT-214", vehicleType: "Moto", vehicleDays: 2, failures: 1, minor: 0, moderate: 1, critical: 0,
  lastFailureAt: "2026-11-24T13:00:00.000Z", lastMaintenanceId: 7, lastMaintenanceStatus: "in_progress",
  lastMaintenanceAt: "2026-11-25T14:00:00.000Z", openInspectionAlert: false, value: 50,
  evaluation: evaluation({ status: "no_data", label: "Sin datos", reason: "sample_below_minimum", sample: 2 }),
};

// Ana tiene pocas oportunidades: su 75 % no se debe mostrar ni exportar. Beto sí tiene muestra.
const ana: DriverDelayRow = {
  driverId: 9, driverName: "Ana López", value: 75, nd: null, opportunities: 4, late: 3, attributable: 3, unattributed: 0,
  evaluation: evaluation({ status: "no_data", label: "Sin datos", reason: "sample_below_minimum", sample: 4 }),
};
const beto: DriverDelayRow = {
  driverId: 10, driverName: "Beto Rojas", value: 2.8, nd: null, opportunities: 36, late: 3, attributable: 1, unattributed: 2,
  evaluation: evaluation({ status: "informative", label: "Informativo", reason: "no_rule", sample: 36 }),
};

const evento: FleetFailureEvent = {
  failureId: 100, occurredAt: "2026-11-24T13:00:00.000Z", reportedAt: "2026-11-24T13:20:00.000Z",
  classification: "mechanical_breakdown", incidentTypeCode: "ENGINE", severity: "moderate", plate: "MOT-214",
  routeBatchId: 15, driverId: 9, vehicleMaintenanceId: 7, maintenanceStatus: "in_progress",
  dispatchIncidentId: null, voidedAt: null, voidReason: null, countsAsFailure: true,
};

const caso: DelayCase = {
  dispatchId: 77, trackingCode: "TRK-77", driverId: 9, driverName: "Ana López", routeBatchId: 15, zoneId: 3, shift: "morning",
  windowStart: "2026-11-24T12:00:00.000Z", windowEnd: "2026-11-24T14:00:00.000Z", status: "delivered",
  closedAt: "2026-11-24T14:30:00.000Z", cause: "driver_controllable", causeReason: "Salió tarde del almacén.",
  confirmedByUserId: 1, confirmedAt: "2026-11-24T15:00:00.000Z",
};

const pagina = <T,>(data: T[]): PaginatedResponse<T> => ({ data, meta: { page: 1, limit: 10, pages: 1, total: data.length } });

function responseFor(path: string) {
  if (path === "/reports/fleet-failures") return { data: averias };
  if (path === "/reports/fleet-failures/vehicles") return { data: pagina([vehiculo]) };
  if (path === "/reports/driver-delays") return { data: retrasos };
  if (path === "/reports/driver-delays/drivers") return { data: pagina([ana, beto]) };
  if (path === "/reports/fleet-failures/vehicles/42/events") return { data: pagina([evento]) };
  if (path === "/reports/driver-delays/cases") return { data: pagina([caso]) };
  throw new Error(`Ruta inesperada en la prueba: ${path}`);
}

let get: ReturnType<typeof vi.spyOn>;

function usarRol(roleId: number) {
  useAuthStore.setState({
    user: { id: 1, nombres: "Usuario", apellidos: "Prueba", rol: { id: roleId, nombre: "rol" } } as never,
    access_token: "token",
    refresh_token: null,
  });
}

function abrir(search = "?week=2026-W48") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/app/flota-rendimiento${search}`]}>
        <FlotaRendimientoPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const fila = (texto: string) => screen.getByText(texto).closest("tr") as HTMLElement;

beforeEach(() => {
  usarRol(ROLES.COORDINADOR);
  get = vi.spyOn(api, "get").mockImplementation(async (path: string) => responseFor(path) as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useAuthStore.setState({ user: null, access_token: null, refresh_token: null });
});

describe("ST-386.4 (ES-404) — privacidad del dashboard Flota y repartidores", () => {
  it("solo Coordinación y Supervisión tienen el dashboard en el menú", () => {
    const tiene = (rol: number) => navigationForRole(rol).flatMap((g) => g.items.map((i) => i.title)).includes("Flota y repartidores");
    expect(tiene(ROLES.COORDINADOR)).toBe(true);
    expect(tiene(ROLES.SUPERVISOR)).toBe(true);
    expect(tiene(ROLES.REPARTIDOR)).toBe(false);
    expect(tiene(ROLES.ADMIN)).toBe(false);
  });

  it("un repartidor que entra por el enlace no ve comparativas ni consulta el API", async () => {
    usarRol(ROLES.REPARTIDOR);
    abrir();
    expect(await screen.findByText("Dashboard disponible para Coordinación y Supervisión")).toBeTruthy();
    expect(screen.queryByText("Ana López")).toBeNull();
    expect(screen.queryByRole("button", { name: "Exportar CSV" })).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("bajo la muestra mínima no muestra la tasa de la persona; con muestra sí", async () => {
    abrir();
    await screen.findByText("Ana López");

    const filaAna = fila("Ana López");
    expect(within(filaAna).queryByText(/75/)).toBeNull();
    expect(within(filaAna).getByText(/Muestra baja \(4 oportunidades\)/)).toBeTruthy();

    const filaBeto = fila("Beto Rojas");
    expect(within(filaBeto).getByText(/2,8\s*%/)).toBeTruthy();
  });

  it("la exportación tampoco lleva la tasa de una persona con muestra baja y avisa su uso", () => {
    const csv = fleetExposureCsv({ from: FROM, to: TO, vehicleType: "", shift: "Todos", averias, retrasos, vehicles: [vehiculo], drivers: [ana, beto] });
    const lineaAna = csv.split("\r\n").find((l) => l.startsWith("Ana López"))!;
    expect(lineaAna).not.toContain("75");
    expect(lineaAna).toContain("Muestra baja");
    expect(csv.split("\r\n").find((l) => l.startsWith("Beto Rojas"))).toContain("2.8");
    expect(csv).toContain("Una tasa por sí sola no decide acciones laborales.");
  });
});

describe("ST-386.4 (ES-404) — textos, N/D y filtros", () => {
  it("explica el N/D sin mostrar códigos del back", async () => {
    abrir();
    expect(await screen.findByText("No hubo jornadas-vehículo operadas en el período.")).toBeTruthy();
    expect(screen.getAllByText("Todavía no hay una meta aprobada: el valor es solo informativo.").length).toBeGreaterThan(0);
    expect(screen.queryByText(/no_operating_days|no_rule|sample_below_minimum/)).toBeNull();
    expect(screen.queryByText(/ES-403/)).toBeNull();
  });

  it("la placa con pocas jornadas avisa muestra baja y el mantenimiento sale en español", async () => {
    const user = userEvent.setup();
    abrir();
    await screen.findByText("MOT-214");

    const filaPlaca = fila("MOT-214");
    expect(within(filaPlaca).getByText(/muestra baja \(2 jornadas\)/)).toBeTruthy();
    expect(within(filaPlaca).getByText(/En curso/)).toBeTruthy();
    expect(within(filaPlaca).queryByText(/in_progress/)).toBeNull();

    const boton = screen.getByRole("button", { name: "Ver eventos de MOT-214" });
    await user.click(boton);
    const detalle = await screen.findByText("Avería mecánica");
    expect(boton.getAttribute("aria-controls")).toBe("vehicle-events-42");
    expect(within(detalle.closest("tr") as HTMLElement).getByText("En curso")).toBeTruthy();
  });

  it("el estado del despacho en las causas sale en español", async () => {
    const user = userEvent.setup();
    abrir();
    await screen.findByText("Ana López");
    await user.click(screen.getByRole("button", { name: "Ver causas de Ana López" }));
    expect(await screen.findByText("Entregado")).toBeTruthy();
    expect(screen.queryByText("delivered")).toBeNull();
  });

  it("valida la semana escrita a mano (navegadores sin selector de semana)", async () => {
    const user = userEvent.setup();
    abrir();
    await screen.findByText("Ana López");
    get.mockClear();

    const semana = screen.getByLabelText("Semana");
    // Sin selector de semana el campo acepta cualquier texto; aquí queda vacío o mal escrito.
    fireEvent.change(semana, { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    expect(screen.getByText("Escribe la semana como año-W-número, por ejemplo 2026-W48.")).toBeTruthy();
    expect(semana.getAttribute("aria-invalid")).toBe("true");
    expect(get).not.toHaveBeenCalled();

    fireEvent.change(semana, { target: { value: "2026-W49" } });
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    await waitFor(() => expect(get).toHaveBeenCalledWith("/reports/fleet-failures", expect.objectContaining({
      params: expect.objectContaining({ from: "2026-11-30", to: "2026-12-06" }),
    })));
  });
});
