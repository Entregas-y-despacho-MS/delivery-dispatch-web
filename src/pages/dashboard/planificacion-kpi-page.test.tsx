// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ROLES } from "@/config/roles";
import { useAuthStore } from "@/shared/store/use-auth-store";

const { useZonasMock } = vi.hoisted(() => ({ useZonasMock: vi.fn() }));

vi.mock("@/domains/catalogos", () => ({ useZonas: useZonasMock }));
vi.mock("@/domains/indicadores", async () => {
  const React = await import("react");
  return {
    PlanificacionTablero: ({ modoFiltroZona }: { modoFiltroZona: "catalogo" | "id" }) =>
      React.createElement("output", { "data-testid": "modo-filtro-zona" }, modoFiltroZona),
  };
});

import PlanificacionKpiPage from "./planificacion-kpi-page";

const zonasMock = { data: [], isError: false, isFetching: false, error: null, refetch: vi.fn() };

function establecerRol(rolId: number) {
  useAuthStore.setState({
    user: { id: "test-user", nombres: "Usuario", apellidos: "Prueba", rol: { id: rolId, nombre: "Rol de prueba" } },
    access_token: "test-token",
    refresh_token: null,
  });
}

beforeEach(() => {
  useZonasMock.mockReturnValue(zonasMock);
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null, access_token: null, refresh_token: null });
  vi.clearAllMocks();
});

describe("PlanificacionKpiPage — acceso al filtro de zona", () => {
  it("evita consultar el catálogo restringido para Supervisor y habilita el filtro por ID", () => {
    establecerRol(ROLES.SUPERVISOR);

    render(<PlanificacionKpiPage />);

    expect(screen.getByTestId("modo-filtro-zona").textContent).toBe("id");
    expect(useZonasMock).toHaveBeenCalledWith({ page: 1, limit: 100 }, { enabled: false });
  });

  it("mantiene el catálogo por nombre para Coordinador y Root", () => {
    for (const rolId of [ROLES.COORDINADOR, ROLES.ROOT]) {
      cleanup();
      establecerRol(rolId);

      render(<PlanificacionKpiPage />);

      expect(screen.getByTestId("modo-filtro-zona").textContent).toBe("catalogo");
    }
    expect(useZonasMock).toHaveBeenLastCalledWith({ page: 1, limit: 100 }, { enabled: true });
  });
});
