// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { navigationForRole } from "@/config/navigation";
import { portalHref } from "@/config/portal-routes";
import { ROLES } from "@/config/roles";
import type {
  OpcionIndicador,
  CasosColaPlanificacion,
  ParametrosCoberturaPlanificacion,
  ReporteCoberturaPlanificacion,
} from "@/domains/indicadores";

vi.stubEnv("VITE_API_URL", "http://localhost:3001/api");
const { default: api } = await import("@/shared/lib/axios");
const { PlanificacionTablero } = await import("@/domains/indicadores");

const ZONAS: OpcionIndicador[] = [{ id: 1, nombre: "Sur" }, { id: 2, nombre: "Centro" }];
const CORTES = {
  id: 51,
  cutoffAt: "2026-11-30T15:00:00.000Z",
  snapshotAt: "2026-11-30T15:01:00.000Z",
  reviewEndTime: "16:00",
  routeCutoffTime: "17:00",
  eligibilityRuleVersion: 3,
  eligibilityWindowMinutes: 30,
};

function reporte(params: Partial<ParametrosCoberturaPlanificacion> = {}): ReporteCoberturaPlanificacion {
  const zona = params.zoneId ?? null;
  return {
    calculationVersion: "route-cutoff-coverage-v1",
    from: params.from ?? "2026-11-01",
    to: params.to ?? "2026-11-30",
    eligible: zona === 1 ? 10 : zona === 2 ? 20 : 100,
    covered: zona === 1 ? 7 : zona === 2 ? 18 : 87,
    unrouted: zona === 1 ? 3 : zona === 2 ? 2 : 13,
    excluded: 2,
    value: zona === 1 ? 70 : zona === 2 ? 90 : 87,
    nd: null,
    daysWithSnapshot: 2,
    daysWithoutSnapshot: 1,
    evaluation: {
      code: "planning_route_coverage",
      betterDirection: "higher",
      day: "2026-11-30",
      zoneId: zona,
      value: zona === 1 ? 70 : zona === 2 ? 90 : 87,
      sample: zona === 1 ? 10 : zona === 2 ? 20 : 100,
      status: "informative",
      label: "Informativo",
      reason: "no_rule",
      detail: null,
      ruleVersionId: null,
      rule: null,
    },
    trend: [
      {
        date: "2026-11-01",
        eligible: 90,
        covered: 70,
        unrouted: 20,
        excluded: 1,
        value: 77.8,
        nd: null,
        cutoff: { ...CORTES, id: 50, cutoffAt: "2026-11-01T15:00:00.000Z", snapshotAt: "2026-11-01T15:01:00.000Z" },
      },
      { date: "2026-11-02", eligible: 0, covered: 0, unrouted: 0, excluded: 0, value: null, nd: "no_snapshot", cutoff: null },
      { date: "2026-11-30", eligible: 100, covered: 87, unrouted: 13, excluded: 2, value: 87, nd: null, cutoff: CORTES },
    ],
  };
}

function casos(pagina = 1, zoneId = 1, total = 13): CasosColaPlanificacion {
  return {
    data: [{
      date: "2026-11-30",
      cutoffId: 51,
      dispatchId: 81,
      status: "unrouted",
      block: { code: "without_batch", detail: "Sin lote confirmado" },
      exclusion: null,
      routeBatchId: null,
      routeVersion: null,
      windowStart: "2026-11-30T13:00:00.000Z",
      zoneId,
      warehouseId: null,
      detailPath: "/dispatches/81/detail",
    }],
    meta: { page: pagina, limit: 10, total, pages: Math.ceil(total / 10) },
  };
}

let obtenerReporte: (params: Partial<ParametrosCoberturaPlanificacion>) => ReporteCoberturaPlanificacion = () => reporte();
let obtenerCasos: (params: { page?: number; zoneId?: number }) => CasosColaPlanificacion = (params) =>
  casos(params.page ?? 1, params.zoneId ?? 1, params.zoneId === 2 ? 2 : 13);

beforeEach(() => {
  obtenerReporte = (params) => reporte(params);
  obtenerCasos = (params) => casos(params.page ?? 1, params.zoneId ?? 1, params.zoneId === 2 ? 2 : 13);
  vi.spyOn(api, "get").mockImplementation(async (ruta: string, config?: AxiosRequestConfig) => {
    if (ruta === "/delivery-zones") return {
      data: ZONAS.map((zona) => ({ id: zona.id, name: zona.nombre })),
      meta: { page: 1, limit: 100, total: ZONAS.length, pages: 1 },
    } as never;
    const params = (config?.params ?? {}) as Partial<ParametrosCoberturaPlanificacion> & { page?: number; zoneId?: number };
    if (ruta.endsWith("/cases")) return { data: obtenerCasos(params) } as never;
    return { data: obtenerReporte(params) } as never;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function UbicacionActual() {
  const location = useLocation();
  return <output data-testid="ubicacion">{location.pathname + location.search}</output>;
}

function abrir(busqueda = "?desde=2026-11-01&hasta=2026-11-30", modoFiltroZona: "catalogo" | "id" = "catalogo") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/app/reportes/planificacion${busqueda}`]}>
        <PlanificacionTablero zonas={ZONAS} errorZonas={null} cargandoZonas={false} onReintentarZonas={vi.fn()} modoFiltroZona={modoFiltroZona} />
        <UbicacionActual />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const llamadasAResumen = () => vi.mocked(api.get).mock.calls
  .filter(([ruta]) => ruta === "/reports/route-cutoff-coverage");

describe("dashboard Planificación (ST-384.3 / ES-395)", () => {
  it("presenta el snapshot, la tendencia con huecos N/D, el desglose oficial por zona y la cola", async () => {
    abrir();

    expect(await screen.findByText("87,0 %")).toBeTruthy();
    expect(screen.getByText("Informativo")).toBeTruthy();
    expect(screen.getByText("Corte confirmado")).toBeTruthy();
    expect(screen.getByText("v3")).toBeTruthy();
    expect(screen.getByText(/2 cortes con snapshot/)).toBeTruthy();
    expect(screen.getByRole("figure", { name: "Tendencia de cobertura por día de ruta" }).textContent).toMatch(/2 nov: N\/D/);
    const zonas = await screen.findByRole("list");
    expect(within(zonas).getByText("Centro")).toBeTruthy();
    expect(within(zonas).getByText("Sur")).toBeTruthy();

    const tabla = await screen.findByRole("table", { name: "Despachos sin ruta confirmada" });
    expect(within(tabla).getByText("#81")).toBeTruthy();
    expect(within(tabla).getByText("Sin lote confirmado")).toBeTruthy();
    expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage",
      expect.objectContaining({ params: { from: "2026-11-01", to: "2026-11-30" } }));
    expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage/cases",
      expect.objectContaining({ params: { from: "2026-11-01", to: "2026-11-30", status: "unrouted", page: 1, limit: 10 } }));
    expect(llamadasAResumen().some(([, config]) => (config?.params as { zoneId?: number } | undefined)?.zoneId === 1)).toBe(true);
    expect(llamadasAResumen().some(([, config]) => (config?.params as { zoneId?: number } | undefined)?.zoneId === 2)).toBe(true);
  });

  it("aplica zona y turno al resumen y cola, reinicia la página y deja los filtros en la URL", async () => {
    const user = userEvent.setup();
    abrir("?desde=2026-11-01&hasta=2026-11-30&pagina=2");
    await screen.findByRole("table", { name: "Despachos sin ruta confirmada" });

    await user.selectOptions(screen.getByRole("combobox", { name: "Zona" }), "2");
    await user.selectOptions(screen.getByRole("combobox", { name: "Turno" }), "afternoon");

    await waitFor(() => {
      expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage",
        expect.objectContaining({ params: { from: "2026-11-01", to: "2026-11-30", zoneId: 2, shift: "afternoon" } }));
      expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage/cases",
        expect.objectContaining({ params: { from: "2026-11-01", to: "2026-11-30", zoneId: 2, shift: "afternoon", status: "unrouted", page: 1, limit: 10 } }));
    });
    expect(screen.getByTestId("ubicacion").textContent).toContain("zona=2");
    expect(screen.getByTestId("ubicacion").textContent).toContain("turno=afternoon");
    expect(screen.getByTestId("ubicacion").textContent).not.toContain("pagina=2");
  });

  it("página la cola y abre el despacho con el mismo período, zona, turno y página de retorno", async () => {
    const user = userEvent.setup();
    abrir("?desde=2026-11-01&hasta=2026-11-30&zona=1&turno=morning");
    await screen.findByRole("table", { name: "Despachos sin ruta confirmada" });

    await user.click(screen.getByRole("button", { name: /Siguiente/ }));
    await waitFor(() => expect(screen.getByTestId("ubicacion").textContent).toContain("pagina=2"));
    await waitFor(() => expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage/cases",
      expect.objectContaining({ params: expect.objectContaining({ page: 2, zoneId: 1, shift: "morning" }) })));

    const enlace = screen.getByRole("link", { name: "Abrir despacho #81" });
    const destino = new URL(enlace.getAttribute("href")!, "http://portal.local");
    expect(destino.pathname).toBe("/app/despachos/81");
    expect(destino.searchParams.get("returnTo")).toBe(screen.getByTestId("ubicacion").textContent);
    expect(destino.searchParams.get("returnTo")).toContain("zona=1");
    expect(destino.searchParams.get("returnTo")).toContain("turno=morning");
    expect(destino.searchParams.get("returnTo")).toContain("pagina=2");
  });

  it("muestra N/D y mensaje explícito cuando no existe snapshot y no hay casos", async () => {
    obtenerReporte = (params) => ({
      ...reporte(params), eligible: 0, covered: 0, unrouted: 0, excluded: 0, value: null, nd: "no_snapshot",
      daysWithSnapshot: 0, daysWithoutSnapshot: 30,
      trend: [{ date: "2026-11-30", eligible: 0, covered: 0, unrouted: 0, excluded: 0, value: null, nd: "no_snapshot", cutoff: null }],
    });
    obtenerCasos = () => ({ data: [], meta: { page: 1, limit: 10, total: 0, pages: 0 } });
    abrir();

    expect((await screen.findAllByText("N/D")).length).toBeGreaterThan(1);
    expect(screen.getAllByText("No hubo un corte de confirmación para las fechas elegidas.").length).toBeGreaterThan(0);
    expect(await screen.findByText("No hay un snapshot de confirmación para revisar en este período.")).toBeTruthy();
    expect(screen.queryByText("0 de 0 despachos elegibles tenían ruta confirmada.")).toBeNull();
  });

  it("si falla el resumen muestra reintento y mantiene visible la cola de casos", async () => {
    vi.mocked(api.get).mockImplementation(async (ruta: string, _config?: AxiosRequestConfig) => {
      if (ruta.endsWith("/cases")) return { data: casos() } as never;
      throw Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" });
    });
    abrir();

    expect(await screen.findByRole("button", { name: /Reintentar/ })).toBeTruthy();
    expect(await screen.findByRole("table", { name: "Despachos sin ruta confirmada" })).toBeTruthy();
    expect(screen.getByText("#81")).toBeTruthy();
  });

  it("si falla la cola, conserva el resumen y ofrece reintentar el detalle", async () => {
    vi.mocked(api.get).mockImplementation(async (ruta: string) => {
      if (ruta.endsWith("/cases")) {
        throw Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" });
      }
      return { data: reporte() } as never;
    });
    abrir();

    expect(await screen.findByText("87,0 %")).toBeTruthy();
    expect(await screen.findByRole("button", { name: /Reintentar/ })).toBeTruthy();
    expect(screen.getByText("No pudimos cargar los despachos sin ruta")).toBeTruthy();
  });

  it("presenta el estado de carga hasta recibir resumen y cola", async () => {
    let completarResumen: (() => void) | undefined;
    let completarCola: (() => void) | undefined;
    vi.mocked(api.get).mockImplementation(async (ruta: string, config?: AxiosRequestConfig) => {
      const params = (config?.params ?? {}) as Partial<ParametrosCoberturaPlanificacion>;
      if (params.zoneId) return { data: reporte(params) } as never;
      return new Promise((resolve) => {
        if (ruta.endsWith("/cases")) completarCola = () => resolve({ data: casos() });
        else completarResumen = () => resolve({ data: reporte(params) });
      }) as never;
    });
    abrir();

    expect(screen.getByLabelText("Cargando cobertura de planificación")).toBeTruthy();
    await act(async () => {
      completarResumen?.();
      completarCola?.();
    });
    expect(await screen.findByText("87,0 %")).toBeTruthy();
  });

  it("rechaza un período invertido y evita consultar el API", async () => {
    abrir("?desde=2026-11-30&hasta=2026-11-01");

    expect((await screen.findByRole("alert")).textContent).toContain("no puede ser posterior");
    expect(vi.mocked(api.get)).not.toHaveBeenCalled();
  });

  it("registra el acceso en navegación para coordinador y supervisor, según sus permisos", () => {
    for (const rol of [ROLES.COORDINADOR, ROLES.SUPERVISOR]) {
      const items = navigationForRole(rol).flatMap((grupo) => grupo.items);
      expect(items.some((item) => item.href === portalHref("planificacionKpi") && item.title === "Planificación y rutas")).toBe(true);
    }
  });

  it("filtra por ID y muestra cobertura histórica sin depender del catálogo", async () => {
    const user = userEvent.setup();
    abrir("?desde=2026-11-01&hasta=2026-11-30", "id");

    expect(await screen.findByText("87,0 %")).toBeTruthy();
    const zona = screen.getByRole("textbox", { name: "ID de zona" });

    await user.type(zona, "0");
    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    expect((await screen.findByRole("alert")).textContent).toContain("ID de zona entero");
    expect(screen.getByTestId("ubicacion").textContent).not.toContain("zona=0");

    await user.clear(zona);
    await user.type(zona, "2");
    await user.click(screen.getByRole("button", { name: "Aplicar" }));

    const desglose = await screen.findByRole("region", { name: "Cobertura por zona" });
    expect(await within(desglose).findByText("Zona #2")).toBeTruthy();
    expect(within(desglose).getByText(/90,0 % · 2 sin ruta/)).toBeTruthy();
    expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage",
      expect.objectContaining({ params: { from: "2026-11-01", to: "2026-11-30", zoneId: 2 } }));
    expect(vi.mocked(api.get)).toHaveBeenCalledWith("/reports/route-cutoff-coverage/cases",
      expect.objectContaining({ params: { from: "2026-11-01", to: "2026-11-30", zoneId: 2, status: "unrouted", page: 1, limit: 10 } }));
  });

});
