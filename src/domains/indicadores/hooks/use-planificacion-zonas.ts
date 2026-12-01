import { keepPreviousData, useQueries } from "@tanstack/react-query";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { parametrosCoberturaPlanificacion } from "../planificacion.reglas";
import { obtenerCoberturaPlanificacion } from "../services/planificacion.service";
import type { FiltrosPlanificacion } from "../types/planificacion.types";
import type { OpcionIndicador } from "../types/indicadores.types";

/** Desglosa por zona usando el agregado autoritativo; no reconstruye totales desde la página de casos. */
export function useCoberturaPorZona(filtros: FiltrosPlanificacion, zonas: readonly OpcionIndicador[], habilitado: boolean) {
  const filtrosComunes = parametrosCoberturaPlanificacion({ ...filtros, zona: null });
  return useQueries({
    queries: zonas.map((zona) => {
      const params = { ...filtrosComunes, zoneId: zona.id };
      return {
        queryKey: ["reports-route-cutoff-coverage", "zone", params],
        queryFn: ({ signal }) => obtenerCoberturaPlanificacion(params, signal),
        enabled: habilitado,
        ...QUERY_POLICIES.operational,
        placeholderData: keepPreviousData,
      };
    }),
  });
}
