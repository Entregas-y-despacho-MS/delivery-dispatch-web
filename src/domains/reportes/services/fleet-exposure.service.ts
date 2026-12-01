import api from "@/shared/lib/axios";
import type {
  DelayCase,
  DriverDelayReport,
  DriverDelayRow,
  ExposureFilters,
  ExposurePageParams,
  FleetFailureEvent,
  FleetFailureEventsParams,
  FleetFailureReport,
  FleetVehicle,
  PaginatedResponse,
} from "../types/fleet-exposure.types";

export async function obtenerResumenAverias(params: ExposureFilters, signal?: AbortSignal): Promise<FleetFailureReport> {
  const { data } = await api.get<FleetFailureReport>("/reports/fleet-failures", {
    params,
    signal,
    skipErrorToast: true,
  });
  return data;
}

export async function obtenerAveriasPorVehiculo(params: ExposurePageParams, signal?: AbortSignal): Promise<PaginatedResponse<FleetVehicle>> {
  const { data } = await api.get<PaginatedResponse<FleetVehicle>>("/reports/fleet-failures/vehicles", {
    params,
    signal,
    skipErrorToast: true,
  });
  return data;
}

export async function obtenerEventosAverias(
  vehicleId: number,
  params: FleetFailureEventsParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<FleetFailureEvent>> {
  const { data } = await api.get<PaginatedResponse<FleetFailureEvent>>(`/reports/fleet-failures/vehicles/${vehicleId}/events`, {
    params,
    signal,
    skipErrorToast: true,
  });
  return data;
}

export async function obtenerResumenRetrasos(params: ExposureFilters, signal?: AbortSignal): Promise<DriverDelayReport> {
  const { data } = await api.get<DriverDelayReport>("/reports/driver-delays", {
    params,
    signal,
    skipErrorToast: true,
  });
  return data;
}

export async function obtenerRetrasosPorRepartidor(params: ExposurePageParams, signal?: AbortSignal): Promise<PaginatedResponse<DriverDelayRow>> {
  const { data } = await api.get<PaginatedResponse<DriverDelayRow>>("/reports/driver-delays/drivers", {
    params,
    signal,
    skipErrorToast: true,
  });
  return data;
}

export async function obtenerCasosRetraso(
  params: ExposurePageParams & { driverId: number },
  signal?: AbortSignal,
): Promise<PaginatedResponse<DelayCase>> {
  const { data } = await api.get<PaginatedResponse<DelayCase>>("/reports/driver-delays/cases", {
    params,
    signal,
    skipErrorToast: true,
  });
  return data;
}
