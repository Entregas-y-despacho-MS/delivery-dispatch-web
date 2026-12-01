import { useMemo } from "react";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { tramosDelPeriodo } from "../calidad.reglas";
import { diasDelRango, problemaPeriodo } from "../indicadores.reglas";
import { escribirFiltrosRecojos, leerFiltrosRecojos, paramsCitas, paramsRma, type FiltrosRecojos } from "../recojos.reglas";
import { listarAlmacenesIndicador, obtenerCitasRecojo, obtenerRecepcionRma } from "../services/recojos.service";

const CITAS = "reports-pickup-appointments";
const RMA = "reports-rma-receipts";

/**
 * Dashboard Recojos y devoluciones (ST-387.3). Cada sección tiene su consulta y sus filtros: un error o una carga
 * en una no tapa a la otra. Las tendencias piden el mismo endpoint por tramos (cifras del back, no de la pantalla).
 */
export function useRecojos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filtros = useMemo(() => leerFiltrosRecojos(searchParams), [searchParams]);
  const problema = problemaPeriodo(filtros.desde, filtros.hasta);
  const habilitado = problema === null;
  const pCitas = useMemo(() => paramsCitas(filtros), [filtros]);
  const pRma = useMemo(() => paramsRma(filtros), [filtros]);
  const comun = { enabled: habilitado, ...QUERY_POLICIES.operational, placeholderData: keepPreviousData };

  const citas = useQuery({ queryKey: [CITAS, pCitas], queryFn: ({ signal }) => obtenerCitasRecojo(pCitas, signal), ...comun });
  const rma = useQuery({ queryKey: [RMA, pRma], queryFn: ({ signal }) => obtenerRecepcionRma(pRma, signal), ...comun });
  const almacenes = useQuery({ queryKey: ["warehouses", "indicator-options"], queryFn: ({ signal }) => listarAlmacenesIndicador(signal), ...QUERY_POLICIES.catalog });

  const tramos = useMemo(() => (habilitado ? tramosDelPeriodo(filtros.desde, filtros.hasta) : []), [habilitado, filtros.desde, filtros.hasta]);
  const tendenciaCitas = useQueries({
    queries: tramos.map((tramo) => {
      const p = { ...paramsCitas({ ...filtros, paginaCita: 1, categoriaCita: null }, tramo), limit: 1 };
      return { queryKey: [CITAS, "tramo", p], queryFn: ({ signal }: { signal: AbortSignal }) => obtenerCitasRecojo(p, signal), ...QUERY_POLICIES.operational };
    }),
  });
  const tendenciaRma = useQueries({
    queries: tramos.map((tramo) => {
      const p = { ...paramsRma({ ...filtros, paginaRma: 1, categoriaRma: null }, tramo), limit: 1 };
      return { queryKey: [RMA, "tramo", p], queryFn: ({ signal }: { signal: AbortSignal }) => obtenerRecepcionRma(p, signal), ...QUERY_POLICIES.operational };
    }),
  });

  const actualizarPeriodo = (cambios: Pick<Partial<FiltrosRecojos>, "desde" | "hasta">) =>
    setSearchParams((actuales) => escribirFiltrosRecojos({ ...leerFiltrosRecojos(actuales), paginaCita: 1, paginaRma: 1, ...cambios }, actuales), { replace: true });

  const actualizarCitas = (cambios: Partial<FiltrosRecojos>) =>
    setSearchParams((actuales) => escribirFiltrosRecojos({ ...leerFiltrosRecojos(actuales), paginaCita: 1, ...cambios }, actuales), { replace: true });

  const actualizarRma = (cambios: Partial<FiltrosRecojos>) =>
    setSearchParams((actuales) => escribirFiltrosRecojos({ ...leerFiltrosRecojos(actuales), paginaRma: 1, ...cambios }, actuales), { replace: true });

  return {
    filtros,
    problema,
    citas,
    rma,
    almacenes: almacenes.data ?? [],
    tendenciaCitas: tendenciaCitas.map((q) => q.data?.value ?? null),
    tendenciaRma: tendenciaRma.map((q, index) => {
      const tramo = tramos[index];
      return {
        mediana: q.data?.value ?? null,
        abiertas: q.data?.open.count ?? null,
        duracionDias: tramo ? diasDelRango(tramo.desde, tramo.hasta) : null,
      };
    }),
    actualizarPeriodo,
    actualizarCitas,
    actualizarRma,
    /** Cambiar de página en una sección no mueve la otra. */
    setPagina: (cambios: Pick<Partial<FiltrosRecojos>, "paginaCita" | "paginaRma">) =>
      setSearchParams((actuales) => escribirFiltrosRecojos({ ...leerFiltrosRecojos(actuales), ...cambios }, actuales), { replace: true }),
    limpiarCitas: () => actualizarCitas({ proveedor: "", almacenCita: null }),
    limpiarRma: () => actualizarRma({ almacenRma: null }),
    recargar: () => Promise.all([citas.refetch(), rma.refetch(), ...tendenciaCitas.map((q) => q.refetch()), ...tendenciaRma.map((q) => q.refetch())]),
  };
}
