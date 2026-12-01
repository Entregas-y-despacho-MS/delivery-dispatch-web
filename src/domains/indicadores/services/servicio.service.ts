import api from "@/shared/lib/axios";
import type {
  CasosOtd,
  DesgloseOtd,
  DimensionOtd,
  GranularidadOtd,
  ParamsOtd,
  ReporteOtd,
  ResultadoCasoOtd,
  TendenciaOtd,
} from "../types/servicio.types";

/*
 * OTD por cohorte de promesa medida (ST-383.2). Coordinador, supervisor o root; sin caché en el back.
 * Todas las rutas comparten filtros, así resumen, tendencia, desglose y casos cuadran entre sí.
 */
const BASE = "/reports/otd";
const opciones = (params: object, signal?: AbortSignal) => ({ params, signal, skipErrorToast: true });

export async function obtenerOtd(params: ParamsOtd, signal?: AbortSignal): Promise<ReporteOtd> {
  const { data } = await api.get<ReporteOtd>(BASE, opciones({ ...params, basis: "promise" }, signal));
  return data;
}

export async function obtenerTendenciaOtd(params: ParamsOtd, granularity: GranularidadOtd, signal?: AbortSignal): Promise<TendenciaOtd> {
  const { data } = await api.get<TendenciaOtd>(`${BASE}/trend`, opciones({ ...params, granularity }, signal));
  return data;
}

export async function obtenerDesgloseOtd(params: ParamsOtd, by: DimensionOtd, signal?: AbortSignal): Promise<DesgloseOtd> {
  const { data } = await api.get<DesgloseOtd>(`${BASE}/breakdown`, opciones({ ...params, by }, signal));
  return data;
}

export async function obtenerCasosOtd(
  params: ParamsOtd,
  pagina: { page: number; limit: number; outcome: ResultadoCasoOtd | null },
  signal?: AbortSignal,
): Promise<CasosOtd> {
  const { outcome, ...resto } = pagina;
  const { data } = await api.get<CasosOtd>(`${BASE}/cases`, opciones({ ...params, ...resto, ...(outcome ? { outcome } : {}) }, signal));
  return data;
}
