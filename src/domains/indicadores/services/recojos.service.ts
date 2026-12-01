import api from "@/shared/lib/axios";
import type { ParamsCitas, ParamsRma, ReporteCitasRecojo, ReporteRma } from "../types/recojos.types";

/* KPI 6 y KPI 7 (ST-387.2): coordinador, supervisor o root; sin caché. Son relojes independientes. */
const opciones = (params: object, signal?: AbortSignal) => ({ params, signal, skipErrorToast: true });

export async function obtenerCitasRecojo(params: ParamsCitas, signal?: AbortSignal): Promise<ReporteCitasRecojo> {
  const { data } = await api.get<ReporteCitasRecojo>("/reports/pickup-appointments", opciones(params, signal));
  return data;
}

export async function obtenerRecepcionRma(params: ParamsRma, signal?: AbortSignal): Promise<ReporteRma> {
  const { data } = await api.get<ReporteRma>("/reports/rma-receipts", opciones(params, signal));
  return data;
}

/** Almacenes activos para los filtros (el back admite hasta 100 por página). */
export async function listarAlmacenesIndicador(signal?: AbortSignal): Promise<{ id: number; nombre: string }[]> {
  const { data } = await api.get<{ data: { id: number; name: string }[] }>("/warehouses", opciones({ active: true, limit: 100 }, signal));
  return data.data.map(({ id, name }) => ({ id, nombre: name }));
}
