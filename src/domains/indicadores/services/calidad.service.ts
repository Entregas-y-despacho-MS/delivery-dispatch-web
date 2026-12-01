import api from "@/shared/lib/axios";
import type { ParamsCalidadEjecucion, ReporteCalidadEjecucion } from "../types/calidad.types";

/** Despachos ejecutados con incidencia (ST-385.2). Coordinador, supervisor o root; sin caché en el back. */
export async function obtenerCalidadEjecucion(params: ParamsCalidadEjecucion, signal?: AbortSignal): Promise<ReporteCalidadEjecucion> {
  const { data } = await api.get<ReporteCalidadEjecucion>("/reports/execution-incidents", { params, signal, skipErrorToast: true });
  return data;
}
