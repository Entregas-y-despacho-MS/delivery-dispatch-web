// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ROLES } from "@/config/roles";
// oxlint-disable-next-line no-restricted-imports -- fixture DTOs para las respuestas del API de ES-403.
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
// oxlint-disable-next-line no-restricted-imports -- la prueba integra la página completa de ES-403.
const { default: FlotaRendimientoPage } = await import("@/pages/dashboard/flota-rendimiento-page");
// oxlint-disable-next-line no-restricted-imports -- pruebas directas de las reglas y exportación de ES-403.
const { isoWeekRange, readExposurePage, readExposureShift, readExposureWeek, readVehicleType } = await import("@/domains/reportes/fleet-exposure.rules");
// oxlint-disable-next-line no-restricted-imports -- pruebas directas de la exportación de ES-403.
const { fleetExposureCsv, fleetExposureFileName, fleetExposureWorksheets } = await import("@/domains/reportes/fleet-exposure.export");

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
Object.assign(HTMLElement.prototype, {
  hasPointerCapture: () => false,
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
  scrollIntoView: () => undefined,
});

const FROM = "2026-11-23";
const TO = "2026-11-29";

const evaluation = (overrides: Partial<KpiEvaluation> = {}): KpiEvaluation => ({
  status: "on_target",
  label: "En meta",
  reason: null,
  detail: null,
  sample: 20,
  ...overrides,
});

const fleetSummary: FleetFailureReport = {
  ruleVersion: "fleet-failures-v1",
  from: FROM,
  to: TO,
  unit: "per_100_vehicle_days",
  value: 5,
  nd: null,
  failures: 1,
  vehicleDays: 20,
  vehicles: 1,
  reconstructedDays: 3,
  leftOut: { accidents: 1, routineMaintenance: 2, voided: 0, outsideOperation: 1 },
  evaluation: evaluation({ status: "warning", label: "Alerta", sample: 20 }),
  trend: [
    { period: FROM, failures: 1, vehicleDays: 20, value: 5 },
    { period: "2026-11-24", failures: 0, vehicleDays: 30, value: 0 },
  ],
};

const delaySummary: DriverDelayReport = {
  ruleVersion: "driver-delays-v1",
  asOf: "2026-11-30T12:00:00.000Z",
  from: FROM,
  to: TO,
  unit: "percentage",
  value: 50,
  nd: null,
  opportunities: 2,
  late: 1,
  attributable: 1,
  unattributed: 0,
  evaluation: evaluation({ status: "informative", label: "Informativo", sample: 2, detail: "Sin regla configurada en este ámbito." }),
  byCause: {
    driver_controllable: 1,
    impossible_route: 0,
    vehicle_failure: 0,
    customer_change: 0,
    force_majeure: 0,
    other_external: 0,
    unattributed: 0,
  },
  notExecutable: 0,
  withoutClosingTime: 0,
  trend: [
    { period: FROM, opportunities: 2, late: 1, attributable: 1, unattributed: 0, value: 50 },
    { period: "2026-11-24", opportunities: 3, late: 1, attributable: 0, unattributed: 1, value: 0 },
  ],
};

const vehicle: FleetVehicle = {
  vehicleId: 42,
  plate: "ABC-123",
  vehicleType: "Van",
  vehicleDays: 20,
  failures: 1,
  minor: 0,
  moderate: 1,
  critical: 0,
  lastFailureAt: "2026-11-24T09:00:00.000Z",
  lastMaintenanceId: 7,
  lastMaintenanceStatus: "completed",
  lastMaintenanceAt: "2026-11-25T10:00:00.000Z",
  openInspectionAlert: true,
  value: 5,
  evaluation: evaluation({ status: "warning", label: "Alerta", sample: 20 }),
};

const driver: DriverDelayRow = {
  driverId: 9,
  driverName: "Ana López",
  value: 50,
  nd: null,
  opportunities: 2,
  late: 1,
  attributable: 1,
  unattributed: 0,
  evaluation: evaluation({ status: "informative", label: "Informativo", sample: 2 }),
};

const failureEvent: FleetFailureEvent = {
  failureId: 100,
  occurredAt: "2026-11-24T09:00:00.000Z",
  reportedAt: "2026-11-24T09:20:00.000Z",
  classification: "mechanical_breakdown",
  incidentTypeCode: "ENGINE",
  severity: "moderate",
  plate: "ABC-123",
  routeBatchId: 15,
  driverId: 9,
  vehicleMaintenanceId: 7,
  maintenanceStatus: "completed",
  dispatchIncidentId: null,
  voidedAt: null,
  voidReason: null,
  countsAsFailure: true,
};

const delayCase: DelayCase = {
  dispatchId: 77,
  trackingCode: "TRK-77",
  driverId: 9,
  driverName: "Ana López",
  routeBatchId: 15,
  zoneId: 3,
  shift: "morning",
  windowStart: "2026-11-24T08:00:00.000Z",
  windowEnd: "2026-11-24T09:00:00.000Z",
  status: "delivered_late",
  closedAt: "2026-11-24T09:20:00.000Z",
  cause: "driver_controllable",
  causeReason: "Se confirmó demora bajo control del repartidor.",
  confirmedByUserId: 1,
  confirmedAt: "2026-11-24T09:30:00.000Z",
};

const paginated = <T,>(data: T[]): PaginatedResponse<T> => ({
  data,
  meta: { page: 1, limit: 10, pages: 1, total: data.length },
});

const eventsResponse = paginated([failureEvent]);
const casesResponse = paginated([delayCase]);

const responseFor = (path: string) => {
  if (path === "/reports/fleet-failures") return { data: fleetSummary };
  if (path === "/reports/fleet-failures/vehicles") return { data: paginated([vehicle]) };
  if (path === "/reports/driver-delays") return { data: delaySummary };
  if (path === "/reports/driver-delays/drivers") return { data: paginated([driver]) };
  if (path === "/reports/fleet-failures/vehicles/42/events") return { data: eventsResponse };
  if (path === "/reports/driver-delays/cases") return { data: casesResponse };
  throw new Error(`Ruta inesperada en la prueba: ${path}`);
};

let getRequest: ReturnType<typeof vi.spyOn>;

function useRole(roleId: number) {
  useAuthStore.setState({
    user: {
      id: 1,
      nombres: "Usuario",
      apellidos: "Prueba",
      rol: { id: roleId, nombre: roleId === ROLES.SUPERVISOR ? "supervisor" : "coordinator" },
    } as never,
    access_token: "token",
    refresh_token: null,
  });
}

function openDashboard(search = "?week=2026-W48&vehicleType=Van&shift=morning") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/app/flota-rendimiento${search}`]}>
        <FlotaRendimientoPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useRole(ROLES.SUPERVISOR);
  getRequest = vi.spyOn(api, "get").mockImplementation(async (path: string) => responseFor(path) as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useAuthStore.setState({ user: null, access_token: null, refresh_token: null });
});

describe("reglas y filtros del dashboard ES-403", () => {
  it("convierte la semana ISO 2026-W48 en los días de operación esperados", () => {
    expect(isoWeekRange("2026-W48")).toEqual({ from: FROM, to: TO });
    expect(readExposureWeek(new URLSearchParams("week=2026-W48"))).toBe("2026-W48");
    expect(isoWeekRange("2026-W54")).toBeNull();
  });

  it("normaliza filtros URL inválidos sin aceptar turnos ni páginas mal formadas", () => {
    const params = new URLSearchParams("vehicleType=%20Van%20&shift=night&vehiclePage=0&driverPage=3");
    expect(readVehicleType(params)).toBe("Van");
    expect(readExposureShift(params)).toBe("");
    expect(readExposurePage(params, "vehiclePage")).toBe(1);
    expect(readExposurePage(params, "driverPage")).toBe(3);
  });

  it("consulta resúmenes y filas con semana, tipo, turno y granularidad diaria", async () => {
    openDashboard();
    expect(await screen.findByRole("heading", { name: "Flota y repartidores" })).toBeTruthy();

    await waitFor(() => {
      expect(getRequest).toHaveBeenCalledWith("/reports/fleet-failures", expect.objectContaining({
        params: expect.objectContaining({ from: FROM, to: TO, vehicleType: "Van", shift: "morning", granularity: "day" }),
      }));
      expect(getRequest).toHaveBeenCalledWith("/reports/driver-delays/drivers", expect.objectContaining({
        params: expect.objectContaining({ from: FROM, to: TO, vehicleType: "Van", shift: "morning", page: 1, limit: 10 }),
      }));
    });

    expect(screen.getByText("Averías durante la operación")).toBeTruthy();
    expect(screen.getByText("Oportunidades por repartidor")).toBeTruthy();
    expect(screen.getAllByText("Alerta").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Informativo").length).toBeGreaterThan(0);
    expect(screen.getByText("ABC-123")).toBeTruthy();
    expect(screen.getByText("Ana López")).toBeTruthy();
  });

  it("aplica una semana, tipo y turno nuevos a las consultas", async () => {
    const user = userEvent.setup();
    openDashboard();
    await screen.findByText("ABC-123");

    fireEvent.change(screen.getByLabelText("Semana"), { target: { value: "2026-W49" } });
    const vehicleTypeField = screen.getByLabelText("Tipo de vehículo");
    await user.clear(vehicleTypeField);
    await user.type(vehicleTypeField, "Moto");
    await user.click(screen.getByRole("combobox", { name: "Turno" }));
    await user.click(screen.getByRole("option", { name: "Tarde" }));
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));

    await waitFor(() => expect(getRequest).toHaveBeenCalledWith("/reports/fleet-failures", expect.objectContaining({
      params: expect.objectContaining({
        from: "2026-11-30",
        to: "2026-12-06",
        vehicleType: "Moto",
        shift: "afternoon",
        granularity: "day",
      }),
    })));
  });

  it("muestra causas y eventos expandidos bajo la semana y enlaza a la ficha del despacho", async () => {
    const user = userEvent.setup();
    openDashboard();

    await screen.findByText("ABC-123");
    await user.click(screen.getByRole("button", { name: "Ver eventos de ABC-123" }));
    expect(await screen.findByText("Avería mecánica")).toBeTruthy();
    expect(getRequest).toHaveBeenCalledWith("/reports/fleet-failures/vehicles/42/events", expect.objectContaining({
      params: { from: FROM, to: TO, page: 1, limit: 5 },
    }));

    await user.click(screen.getByRole("button", { name: "Ver causas de Ana López" }));
    expect(await screen.findByText("Atribuible al repartidor")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir ficha del despacho 77" }).getAttribute("href")).toBe("/app/despachos/77");
    await waitFor(() => expect(getRequest).toHaveBeenCalledWith("/reports/driver-delays/cases", expect.objectContaining({
      params: expect.objectContaining({ from: FROM, to: TO, vehicleType: "Van", shift: "morning", driverId: 9, page: 1, limit: 10 }),
    })));
  });

  it("oculta indicadores personales y exportación a un rol sin permiso y no consulta el API", async () => {
    useRole(ROLES.ADMIN);
    openDashboard();
    expect(await screen.findByText("Dashboard disponible para Coordinación y Supervisión")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Exportar CSV" })).toBeNull();
    expect(getRequest).not.toHaveBeenCalled();
  });
});

describe("exportación ES-403", () => {
  const data = {
    from: FROM,
    to: TO,
    vehicleType: "Van",
    shift: "Mañana",
    averias: fleetSummary,
    retrasos: delaySummary,
    vehicles: [vehicle],
    drivers: [driver],
  };

  it("incluye filtros y solo las filas visibles, con hojas separadas para resumen, placas y repartidores", () => {
    const csv = fleetExposureCsv(data);
    const sheets = fleetExposureWorksheets(data);

    expect(csv).toContain(`Desde,${FROM}`);
    expect(csv).toContain("Averías durante la operación");
    expect(csv).toContain("ABC-123");
    expect(csv).toContain("Ana López");
    expect(csv).toContain("Filas de la página actualmente visible; no incluye el detalle desplegable.");
    expect(csv).not.toContain("TRK-77");
    expect(sheets.map((sheet) => sheet.nombre)).toEqual(["Resumen", "Placas", "Repartidores"]);
    expect(fleetExposureFileName(FROM, TO, "xlsx")).toBe(`flota-repartidores-${FROM}_${TO}.xlsx`);
  });
});
