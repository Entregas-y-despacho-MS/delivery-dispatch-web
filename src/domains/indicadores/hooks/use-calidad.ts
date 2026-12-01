import { useMemo } from "react";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { escribirFiltrosCalidad, leerFiltrosCalidad, paramsCalidad, tramosDelPeriodo, type FiltrosCalidad } from "../calidad.reglas";
import { problemaPeriodo } from "../indicadores.reglas";
import { obtenerCalidadEjecucion } from "../services/calidad.service";

const CLAVE = "reports-execution-incidents";

/**
 * Dashboard Calidad (ST-385.3). Un pedido trae tarjeta, desgloses y eventos con los mismos filtros. La tendencia
 * pide el mismo endpoint por tramos (sin eventos): cada punto es una cifra del back, no un cálculo de la pantalla.
 */
export function useCalidad() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filtros = useMemo(() => leerFiltrosCalidad(searchParams), [searchParams]);
  const problema = problemaPeriodo(filtros.desde, filtros.hasta);
  const params = useMemo(() => paramsCalidad(filtros), [filtros]);
  const habilitado = problema === null;

  const reporte = useQuery({
    queryKey: [CLAVE, params],
    queryFn: ({ signal }) => obtenerCalidadEjecucion(params, signal),
    enabled: habilitado,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });

  const tramos = useMemo(() => (habilitado ? tramosDelPeriodo(filtros.desde, filtros.hasta) : []), [habilitado, filtros.desde, filtros.hasta]);
  const tendencia = useQueries({
    queries: tramos.map((tramo) => {
      const p = { ...paramsCalidad({ ...filtros, pagina: 1 }, tramo), limit: 1 };
      return {
        queryKey: [CLAVE, "tramo", p],
        queryFn: ({ signal }: { signal: AbortSignal }) => obtenerCalidadEjecucion(p, signal),
        ...QUERY_POLICIES.operational,
      };
    }),
  });

  const actualizar = (cambios: Partial<FiltrosCalidad>) =>
    setSearchParams((actuales) => escribirFiltrosCalidad({ ...leerFiltrosCalidad(actuales), pagina: 1, ...cambios }, actuales), { replace: true });

  return {
    filtros,
    problema,
    reporte,
    /** Un valor por tramo: null si ese tramo es N/D o todavía no llegó. */
    tendencia: tendencia.map((q) => (q.data && q.data.kpi.available ? q.data.kpi.value : null)),
    actualizar,
    setPagina: (pagina: number) => actualizar({ pagina }),
    limpiarFiltros: () => actualizar({ zona: null, causa: null, gravedad: null, intento: null }),
    recargar: () => Promise.all([reporte.refetch(), ...tendencia.map((q) => q.refetch())]),
  };
}
