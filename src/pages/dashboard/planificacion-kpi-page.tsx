import { useMemo } from "react";

import { useZonas } from "@/domains/catalogos";
import { PlanificacionTablero } from "@/domains/indicadores";

const PARAMS_ZONAS = { page: 1, limit: 100 };

/** Vista de indicadores de cobertura al corte; la planificación operativa conserva su propia página. */
export default function PlanificacionKpiPage() {
  const zonas = useZonas(PARAMS_ZONAS);
  const opcionesZona = useMemo(() => zonas.data.map((zona) => ({ id: zona.id, nombre: zona.name })), [zonas.data]);
  return (
    <PlanificacionTablero
      zonas={opcionesZona}
      errorZonas={zonas.isError ? zonas.error : null}
      cargandoZonas={zonas.isFetching}
      onReintentarZonas={() => void zonas.refetch()}
    />
  );
}
