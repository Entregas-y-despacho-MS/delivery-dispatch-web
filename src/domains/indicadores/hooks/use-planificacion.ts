import { useEffect, useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { problemaPeriodo, PERIODO_POR_DEFECTO, rangoDeDias } from "../indicadores.reglas";
import {
  escribirFiltrosPlanificacion,
  leerFiltrosPlanificacion,
  parametrosCasosPlanificacion,
  parametrosCoberturaPlanificacion,
} from "../planificacion.reglas";
import { obtenerCoberturaPlanificacion, obtenerColaPlanificacion } from "../services/planificacion.service";
import type { FiltrosPlanificacion } from "../types/planificacion.types";

const CLAVE = "reports-route-cutoff-coverage";

/** Dashboard de cobertura al corte. El resumen y la cola comparten el mismo universo de filtros. */
export function usePlanificacion() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filtros = useMemo(() => leerFiltrosPlanificacion(searchParams), [searchParams]);
  const problema = problemaPeriodo(filtros.desde, filtros.hasta);
  const parametrosResumen = useMemo(() => parametrosCoberturaPlanificacion(filtros), [filtros]);
  const parametrosCola = useMemo(() => parametrosCasosPlanificacion(filtros), [filtros]);
  const habilitado = problema === null;
  const comun = { enabled: habilitado, ...QUERY_POLICIES.operational, placeholderData: keepPreviousData };

  useEffect(() => {
    if (searchParams.has("desde") && searchParams.has("hasta")) return;
    setSearchParams((actuales) => escribirFiltrosPlanificacion(leerFiltrosPlanificacion(actuales), actuales), { replace: true });
  }, [searchParams, setSearchParams]);

  const reporte = useQuery({
    queryKey: [CLAVE, "summary", parametrosResumen],
    queryFn: ({ signal }) => obtenerCoberturaPlanificacion(parametrosResumen, signal),
    ...comun,
  });
  const casos = useQuery({
    queryKey: [CLAVE, "cases", parametrosCola],
    queryFn: ({ signal }) => obtenerColaPlanificacion(parametrosCola, signal),
    ...comun,
  });

  const actualizar = (cambios: Partial<FiltrosPlanificacion>, reiniciarPagina = true) =>
    setSearchParams((actuales) => {
      const leidos = leerFiltrosPlanificacion(actuales);
      return escribirFiltrosPlanificacion({
        ...leidos,
        ...cambios,
        pagina: reiniciarPagina ? 1 : (cambios.pagina ?? leidos.pagina),
      }, actuales);
    }, { replace: true });

  const defecto = rangoDeDias(PERIODO_POR_DEFECTO);
  const hayFiltros = filtros.desde !== defecto.desde || filtros.hasta !== defecto.hasta || filtros.zona !== null || filtros.turno !== null;

  return {
    filtros,
    problema,
    reporte,
    casos,
    hayFiltros,
    actualizar,
    setPagina: (pagina: number) => actualizar({ pagina }, false),
    limpiarFiltros: () => actualizar({ desde: defecto.desde, hasta: defecto.hasta, zona: null, turno: null }),
    recargar: () => Promise.all([reporte.refetch(), casos.refetch()]),
  };
}
