import api from "@/shared/lib/axios";
import type {
  CasosColaPlanificacion,
  ParametrosCasosPlanificacion,
  ParametrosCoberturaPlanificacion,
  ReporteCoberturaPlanificacion,
} from "../types/planificacion.types";

const BASE = "/reports/route-cutoff-coverage";
const opciones = (params: object, signal?: AbortSignal) => ({ params, signal, skipErrorToast: true });

export async function obtenerCoberturaPlanificacion(params: ParametrosCoberturaPlanificacion, signal?: AbortSignal): Promise<ReporteCoberturaPlanificacion> {
  const { data } = await api.get<ReporteCoberturaPlanificacion>(BASE, opciones(params, signal));
  return data;
}

export async function obtenerColaPlanificacion(params: ParametrosCasosPlanificacion, signal?: AbortSignal): Promise<CasosColaPlanificacion> {
  const { data } = await api.get<CasosColaPlanificacion>(BASE + "/cases", opciones(params, signal));
  return data;
}
