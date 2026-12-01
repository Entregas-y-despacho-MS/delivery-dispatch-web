import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { diasDelRango, problemaPeriodo } from "../indicadores.reglas";
import {
  CASOS_POR_PAGINA,
  DIMENSION_NIVELES,
  DIMENSION_ZONAS,
  escribirFiltrosServicio,
  granularidadPara,
  leerFiltrosServicio,
  opcionesDesdeDesglose,
  paramsOtd,
  type FiltrosServicio,
} from "../servicio.reglas";
import { obtenerCasosOtd, obtenerDesgloseOtd, obtenerOtd, obtenerTendenciaOtd } from "../services/servicio.service";

const CLAVE = "reports-otd";

/**
 * Dashboard Servicio y promesas (ST-383.3). Filtros en la URL; tarjeta, tendencia, desglose por zona y casos se
 * piden con los mismos filtros. Con un período inválido no se consulta. Los casos solo al abrir el detalle.
 */
export function useServicio() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filtros = useMemo(() => leerFiltrosServicio(searchParams), [searchParams]);
  const problema = problemaPeriodo(filtros.desde, filtros.hasta);
  const params = useMemo(() => paramsOtd(filtros), [filtros]);
  const paramsOpciones = useMemo(() => ({ from: filtros.desde, to: filtros.hasta }), [filtros.desde, filtros.hasta]);
  const granularidad = granularidadPara(diasDelRango(filtros.desde, filtros.hasta));
  const habilitado = problema === null;
  const comun = { enabled: habilitado, ...QUERY_POLICIES.operational, placeholderData: keepPreviousData };

  const resumen = useQuery({ queryKey: [CLAVE, "summary", params], queryFn: ({ signal }) => obtenerOtd(params, signal), ...comun });
  const tendencia = useQuery({
    queryKey: [CLAVE, "trend", params, granularidad],
    queryFn: ({ signal }) => obtenerTendenciaOtd(params, granularidad, signal),
    ...comun,
  });
  const zonas = useQuery({
    queryKey: [CLAVE, "breakdown", params, DIMENSION_ZONAS],
    queryFn: ({ signal }) => obtenerDesgloseOtd(params, DIMENSION_ZONAS, signal),
    ...comun,
  });
  const opciones = useQuery({
    queryKey: [CLAVE, "filter-options", paramsOpciones],
    queryFn: async ({ signal }) => {
      const [zonasDisponibles, nivelesDisponibles] = await Promise.all([
        obtenerDesgloseOtd(paramsOpciones, DIMENSION_ZONAS, signal),
        obtenerDesgloseOtd(paramsOpciones, DIMENSION_NIVELES, signal),
      ]);
      return {
        zonas: opcionesDesdeDesglose(zonasDisponibles.rows, "Zona"),
        niveles: opcionesDesdeDesglose(nivelesDisponibles.rows, "Nivel"),
      };
    },
    ...comun,
  });
  const paginaCasos = { page: filtros.pagina, limit: CASOS_POR_PAGINA, outcome: filtros.resultado };
  const casos = useQuery({
    queryKey: [CLAVE, "cases", params, paginaCasos],
    queryFn: ({ signal }) => obtenerCasosOtd(params, paginaCasos, signal),
    ...comun,
    enabled: habilitado && filtros.detalle,
  });

  /** Cambiar un filtro vuelve a la página 1 de los casos. */
  const actualizar = (cambios: Partial<FiltrosServicio>) =>
    setSearchParams((actuales) => escribirFiltrosServicio({ ...leerFiltrosServicio(actuales), pagina: 1, ...cambios }, actuales), { replace: true });

  return {
    filtros,
    problema,
    granularidad,
    resumen,
    tendencia,
    zonas,
    opciones,
    casos,
    actualizar,
    limpiarFiltros: () => actualizar({ zona: null, nivel: null }),
    abrirDetalle: (resultado: FiltrosServicio["resultado"] = null) => actualizar({ detalle: true, resultado }),
    cerrarDetalle: () => actualizar({ detalle: false, resultado: null }),
    setPagina: (pagina: number) => actualizar({ pagina }),
    recargar: () => Promise.all([
      resumen.refetch(),
      tendencia.refetch(),
      zonas.refetch(),
      opciones.refetch(),
      filtros.detalle ? casos.refetch() : null,
    ]),
  };
}
