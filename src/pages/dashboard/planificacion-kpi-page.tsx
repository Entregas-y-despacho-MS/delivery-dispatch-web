import { useMemo } from "react";

import { ROLES } from "@/config/roles";
import { useZonas } from "@/domains/catalogos";
import { PlanificacionTablero } from "@/domains/indicadores";
import { useAuthStore } from "@/shared/store/use-auth-store";

const PARAMS_ZONAS = { page: 1, limit: 100 };

/** Vista de indicadores de cobertura al corte; la planificación operativa conserva su propia página. */
export default function PlanificacionKpiPage() {
  const rolId = useAuthStore((state) => state.user?.rol.id);
  const filtroZonaPorId = rolId === ROLES.SUPERVISOR;
  const zonas = useZonas(PARAMS_ZONAS, { enabled: !filtroZonaPorId });
  const opcionesZona = useMemo(() => zonas.data.map((zona) => ({ id: zona.id, nombre: zona.name })), [zonas.data]);
  return (
    <PlanificacionTablero
      zonas={opcionesZona}
      errorZonas={zonas.isError ? zonas.error : null}
      cargandoZonas={zonas.isFetching}
      onReintentarZonas={() => void zonas.refetch()}
      modoFiltroZona={filtroZonaPorId ? "id" : "catalogo"}
    />
  );
}
