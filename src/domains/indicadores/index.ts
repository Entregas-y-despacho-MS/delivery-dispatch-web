export type { EvaluacionKpi } from "./types/kpi.types";
export type { OpcionIndicador } from "./types/indicadores.types";
export type {
  CasosColaPlanificacion,
  ParametrosCoberturaPlanificacion,
  ReporteCoberturaPlanificacion,
} from "./types/planificacion.types";
// Dashboard Servicio y promesas (ST-383.3).
export { ServicioTablero } from "./components/servicio-tablero";
// Dashboard de cobertura de planificación al corte (ST-384.3).
export { PlanificacionTablero } from "./components/planificacion-tablero";
// Dashboard Calidad (ST-385.3).
export { CalidadTablero } from "./components/calidad-tablero";
// Dashboard Recojos y devoluciones (ST-387.3).
export { RecojosTablero } from "./components/recojos-tablero";
