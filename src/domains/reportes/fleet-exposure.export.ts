import { semanticStatus } from "@/domains/kpi-rules";
import type { Celda } from "./reportes.exportar";
import { celdaCsv } from "./reportes.exportar";
import type { HojaXlsx } from "./reportes.xlsx";
import type { DriverDelayReport, DriverDelayRow, FleetFailureReport, FleetVehicle } from "./types/fleet-exposure.types";

export interface FleetExposureExportData {
  from: string;
  to: string;
  vehicleType: string;
  shift: string;
  averias: FleetFailureReport;
  retrasos: DriverDelayReport;
  vehicles: readonly FleetVehicle[];
  drivers: readonly DriverDelayRow[];
}

function statusLabel(status: FleetFailureReport["evaluation"]["status"], label: string): string {
  return label || semanticStatus(status).label;
}

function fleetSummaryRows(data: FleetExposureExportData): Celda[][] {
  const failureEvaluation = data.averias.evaluation;
  const delayEvaluation = data.retrasos.evaluation;
  return [
    ["KPI", "Valor", "Unidad", "Estado", "Muestra", "Numerador", "Jornadas reconstruidas", "Sin atribuir", "Nota"],
    [
      "Averías durante la operación",
      data.averias.value,
      "averías por 100 jornadas-vehículo",
      statusLabel(failureEvaluation.status, failureEvaluation.label),
      data.averias.vehicleDays,
      data.averias.failures,
      data.averias.reconstructedDays,
      null,
      data.averias.nd ? "N/D: no hubo jornadas-vehículo." : failureEvaluation.detail,
    ],
    [
      "Retrasos atribuibles al repartidor",
      data.retrasos.value,
      "% de oportunidades ejecutables",
      statusLabel(delayEvaluation.status, delayEvaluation.label),
      data.retrasos.opportunities,
      data.retrasos.attributable,
      null,
      data.retrasos.unattributed,
      data.retrasos.nd ? "N/D: no hubo oportunidades ejecutables." : delayEvaluation.detail,
    ],
    [],
    ["Averías excluidas de la tasa", "Cantidad"],
    ["Accidentes", data.averias.leftOut.accidents],
    ["Mantenimiento rutinario", data.averias.leftOut.routineMaintenance],
    ["Registros anulados", data.averias.leftOut.voided],
    ["Fallas fuera de operación", data.averias.leftOut.outsideOperation],
    [],
    ["Retrasos por causa", "Cantidad"],
    ["Atribuibles al repartidor", data.retrasos.byCause.driver_controllable],
    ["Ruta imposible", data.retrasos.byCause.impossible_route],
    ["Falla del vehículo", data.retrasos.byCause.vehicle_failure],
    ["Cambio del cliente", data.retrasos.byCause.customer_change],
    ["Fuerza mayor", data.retrasos.byCause.force_majeure],
    ["Otra causa externa", data.retrasos.byCause.other_external],
    ["Sin atribuir", data.retrasos.byCause.unattributed],
  ];
}

function vehicleRows(vehicles: readonly FleetVehicle[]): Celda[][] {
  return [
    ["Placa", "Tipo de vehículo", "Jornadas-vehículo", "Averías válidas", "Leves", "Moderadas", "Críticas", "Alerta de inspección abierta", "Tasa por 100 jornadas", "Estado KPI", "Última avería", "Estado último mantenimiento"],
    ...vehicles.map((vehicle) => [
      vehicle.plate,
      vehicle.vehicleType,
      vehicle.vehicleDays,
      vehicle.failures,
      vehicle.minor,
      vehicle.moderate,
      vehicle.critical,
      vehicle.openInspectionAlert ? "Sí" : "No",
      vehicle.value,
      statusLabel(vehicle.evaluation.status, vehicle.evaluation.label),
      vehicle.lastFailureAt,
      vehicle.lastMaintenanceStatus,
    ]),
  ];
}

function driverRows(drivers: readonly DriverDelayRow[]): Celda[][] {
  return [
    ["Repartidor", "Oportunidades ejecutables", "Retrasos", "Atribuidos", "Sin atribuir", "Muestra evaluada", "Tasa (%)", "Estado KPI"],
    ...drivers.map((driver) => [
      driver.driverName,
      driver.opportunities,
      driver.late,
      driver.attributable,
      driver.unattributed,
      driver.evaluation.sample,
      driver.value,
      statusLabel(driver.evaluation.status, driver.evaluation.label),
    ]),
  ];
}

function filterRows(data: FleetExposureExportData): Celda[][] {
  return [
    ["Tablero Flota y repartidores"],
    ["Desde", data.from],
    ["Hasta", data.to],
    ["Tipo de vehículo", data.vehicleType || "Todos"],
    ["Turno", data.shift || "Todos"],
    ["Cobertura de tablas", "Filas de la página actualmente visible; no incluye el detalle desplegable."],
  ];
}

export function fleetExposureWorksheets(data: FleetExposureExportData): HojaXlsx[] {
  return [
    { nombre: "Resumen", filas: [...filterRows(data), [], ...fleetSummaryRows(data)] },
    { nombre: "Placas", filas: [...filterRows(data), [], ...vehicleRows(data.vehicles)] },
    { nombre: "Repartidores", filas: [...filterRows(data), [], ...driverRows(data.drivers)] },
  ];
}

export function fleetExposureCsv(data: FleetExposureExportData): string {
  const rows: Celda[][] = [
    ...filterRows(data),
    [],
    ["Resumen de KPI"],
    ...fleetSummaryRows(data),
    [],
    ["Placas (página visible)"],
    ...vehicleRows(data.vehicles),
    [],
    ["Repartidores (página visible)"],
    ...driverRows(data.drivers),
  ];
  return "\uFEFF" + rows.map((row) => `${row.map(celdaCsv).join(",")}\r\n`).join("");
}

export function fleetExposureFileName(from: string, to: string, extension: "csv" | "xlsx"): string {
  return `flota-repartidores-${from}_${to}.${extension}`;
}
