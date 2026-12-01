import { useCallback, useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { createQueryKeys } from "@/shared/lib/query-keys";
import {
  currentBoliviaIsoWeek,
  EXPOSURE_PAGE_SIZE,
  isoWeekRange,
  readExposurePage,
  readExposureShift,
  readExposureWeek,
  readVehicleType,
} from "../fleet-exposure.rules";
import {
  obtenerAveriasPorVehiculo,
  obtenerCasosRetraso,
  obtenerEventosAverias,
  obtenerResumenAverias,
  obtenerResumenRetrasos,
  obtenerRetrasosPorRepartidor,
} from "../services/fleet-exposure.service";
import type {
  DelayCasesParams,
  ExposureFilters,
  ExposurePageParams,
  ExposureShift,
  FleetFailureEventsParams,
} from "../types/fleet-exposure.types";

const failureSummaryKeys = createQueryKeys<ExposureFilters>("fleet-failure-summary");
const failureVehiclesKeys = createQueryKeys<ExposurePageParams>("fleet-failure-vehicles");
const delaySummaryKeys = createQueryKeys<ExposureFilters>("driver-delay-summary");
const delayDriversKeys = createQueryKeys<ExposurePageParams>("driver-delay-rows");
const failureEventsKeys = createQueryKeys<FleetFailureEventsParams & { vehicleId: number }>("fleet-failure-events");
const delayCasesKeys = createQueryKeys<DelayCasesParams>("driver-delay-cases");

function replaceSearchParams(
  current: URLSearchParams,
  updates: Record<string, string | undefined>,
): URLSearchParams {
  const next = new URLSearchParams(current);
  Object.entries(updates).forEach(([key, value]) => {
    if (value) next.set(key, value);
    else next.delete(key);
  });
  return next;
}

export function useFleetExposureDashboard({ enabled = true }: { enabled?: boolean } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const week = useMemo(() => readExposureWeek(searchParams), [searchParams]);
  const range = useMemo(() => isoWeekRange(week) ?? isoWeekRange(currentBoliviaIsoWeek())!, [week]);
  const vehicleType = useMemo(() => readVehicleType(searchParams), [searchParams]);
  const shift = useMemo(() => readExposureShift(searchParams), [searchParams]);
  const vehiclePage = useMemo(() => readExposurePage(searchParams, "vehiclePage"), [searchParams]);
  const driverPage = useMemo(() => readExposurePage(searchParams, "driverPage"), [searchParams]);

  const filters = useMemo<ExposureFilters>(() => ({
    ...range,
    ...(vehicleType ? { vehicleType } : {}),
    ...(shift ? { shift } : {}),
    granularity: "week",
  }), [range, shift, vehicleType]);

  const vehicleParams = useMemo<ExposurePageParams>(() => ({
    ...filters,
    page: vehiclePage,
    limit: EXPOSURE_PAGE_SIZE,
  }), [filters, vehiclePage]);

  const driverParams = useMemo<ExposurePageParams>(() => ({
    ...filters,
    page: driverPage,
    limit: EXPOSURE_PAGE_SIZE,
  }), [driverPage, filters]);

  const resumenAverias = useQuery({
    queryKey: failureSummaryKeys.lists(filters),
    queryFn: ({ signal }) => obtenerResumenAverias(filters, signal),
    enabled,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });

  const vehiculos = useQuery({
    queryKey: failureVehiclesKeys.lists(vehicleParams),
    queryFn: ({ signal }) => obtenerAveriasPorVehiculo(vehicleParams, signal),
    enabled,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });

  const resumenRetrasos = useQuery({
    queryKey: delaySummaryKeys.lists(filters),
    queryFn: ({ signal }) => obtenerResumenRetrasos(filters, signal),
    enabled,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });

  const repartidores = useQuery({
    queryKey: delayDriversKeys.lists(driverParams),
    queryFn: ({ signal }) => obtenerRetrasosPorRepartidor(driverParams, signal),
    enabled,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });

  const updateFilters = useCallback((updates: { week?: string; vehicleType?: string; shift?: ExposureShift | "" }) => {
    setSearchParams((current) => replaceSearchParams(current, {
      week: updates.week ?? week,
      vehicleType: "vehicleType" in updates ? updates.vehicleType?.trim() || undefined : vehicleType || undefined,
      shift: "shift" in updates ? updates.shift || undefined : shift || undefined,
      vehiclePage: undefined,
      driverPage: undefined,
      from: undefined,
      to: undefined,
    }), { replace: true });
  }, [setSearchParams, shift, vehicleType, week]);

  const setPage = useCallback((key: "vehiclePage" | "driverPage", page: number) => {
    setSearchParams((current) => replaceSearchParams(current, { [key]: String(page) }), { replace: true });
  }, [setSearchParams]);

  const setWeek = useCallback((value: string) => updateFilters({ week: value }), [updateFilters]);
  const setVehicleType = useCallback((value: string) => updateFilters({ vehicleType: value }), [updateFilters]);
  const setShift = useCallback((value: ExposureShift | "") => updateFilters({ shift: value }), [updateFilters]);
  const applyFilters = useCallback((values: { week: string; vehicleType: string; shift: ExposureShift | "" }) => {
    updateFilters(values);
  }, [updateFilters]);

  const refrescar = useCallback(async () => {
    await Promise.all([
      resumenAverias.refetch(),
      vehiculos.refetch(),
      resumenRetrasos.refetch(),
      repartidores.refetch(),
    ]);
  }, [repartidores, resumenAverias, resumenRetrasos, vehiculos]);

  return {
    week,
    range,
    vehicleType,
    shift,
    filters,
    vehiclePage,
    driverPage,
    setWeek,
    setVehicleType,
    setShift,
    applyFilters,
    setVehiclePage: (page: number) => setPage("vehiclePage", page),
    setDriverPage: (page: number) => setPage("driverPage", page),
    resumenAverias,
    vehiculos,
    resumenRetrasos,
    repartidores,
    refrescar,
  };
}

export function useVehicleFailureEvents(
  vehicleId: number,
  params: FleetFailureEventsParams,
  enabled: boolean,
) {
  return useQuery({
    queryKey: failureEventsKeys.lists({ vehicleId, ...params }),
    queryFn: ({ signal }) => obtenerEventosAverias(vehicleId, params, signal),
    enabled,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });
}

export function useDriverDelayCases(params: DelayCasesParams, enabled: boolean) {
  return useQuery({
    queryKey: delayCasesKeys.lists(params),
    queryFn: ({ signal }) => obtenerCasosRetraso(params, signal),
    enabled,
    ...QUERY_POLICIES.operational,
    placeholderData: keepPreviousData,
  });
}
