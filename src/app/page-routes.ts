import { lazy, type ComponentType } from "react";
import type { PortalRouteKey } from "@/config/portal-routes";

// ── Operación ──
const TableroPage = lazy(() => import("@/pages/dashboard/tablero-page"));
const DespachosPage = lazy(() => import("@/pages/dashboard/despachos-page"));
const HistorialPage = lazy(() => import("@/pages/dashboard/historial-page"));
const SolicitudesCambioPage = lazy(() => import("@/pages/dashboard/solicitudes-cambio-page"));
const DespachoDetallePage = lazy(() => import("@/pages/dashboard/despacho-detalle-page"));
const SolicitudesPage = lazy(() => import("@/pages/dashboard/solicitudes-page"));
const PlanificacionPage = lazy(() => import("@/pages/dashboard/planificacion-page"));
const RecojosPage = lazy(() => import("@/pages/dashboard/recojos-page"));
const RecojosProveedorPage = lazy(() => import("@/pages/dashboard/recojos-proveedor-page"));

// ── Flota ──
const MapaFlotaPage = lazy(() => import("@/pages/dashboard/mapa-flota-page"));
const FlotaPage = lazy(() => import("@/pages/dashboard/flota-page"));
const KpisPortalPage = lazy(() => import("@/pages/dashboard/kpis-portal-page"));
const KpiRulesPage = lazy(() => import("@/pages/dashboard/kpi-rules-page"));
const AlertasPortalPage = lazy(() => import("@/pages/dashboard/alertas-portal-page"));
const UmbralesPortalPage = lazy(() => import("@/pages/dashboard/umbrales-portal-page"));
const FlotaMantenimientoPage = lazy(() => import("@/pages/dashboard/flota-mantenimiento-page"));
const RepartidoresPage = lazy(() => import("@/pages/dashboard/repartidores-page"));

// ── Control ──
const IncidenciasPage = lazy(() => import("@/pages/dashboard/incidencias-page"));
const ReclamosPage = lazy(() => import("@/pages/dashboard/reclamos-page"));
const RecojosRmaPage = lazy(() => import("@/pages/dashboard/recojos-rma-page"));
const CalidadPage = lazy(() => import("@/pages/dashboard/calidad-page"));
const ServicioPage = lazy(() => import("@/pages/dashboard/servicio-page"));
const PlanificacionKpiPage = lazy(() => import("@/pages/dashboard/planificacion-kpi-page"));
const ReportesPage = lazy(() => import("@/pages/dashboard/reportes-page"));
const FlotaRendimientoPage = lazy(() => import("@/pages/dashboard/flota-rendimiento-page"));

// ── Administración ──
const UsuariosPage = lazy(() => import("@/pages/dashboard/usuarios-page"));
const AuditoriaPage = lazy(() => import("@/pages/dashboard/auditoria-page"));
const ConfiguracionPage = lazy(() => import("@/pages/dashboard/configuracion-page"));
const ParametrosPage = lazy(() => import("@/pages/dashboard/parametros-page"));

// ── Catálogos ──
const ZonasPage = lazy(() => import("@/pages/dashboard/catalogos/zonas-page"));
const NivelesServicioPage = lazy(() => import("@/pages/dashboard/catalogos/niveles-servicio-page"));
const MotivosIncidenciaPage = lazy(() => import("@/pages/dashboard/catalogos/motivos-incidencia-page"));
const MotivosReprogramacionPage = lazy(() => import("@/pages/dashboard/catalogos/motivos-reprogramacion-page"));
const TiposIncidenteVehiculoPage = lazy(() => import("@/pages/dashboard/catalogos/tipos-incidente-vehiculo-page"));
// LAZY_ANCHOR — no borres esta línea

export const PAGE_ROUTES = [
  ["tablero", TableroPage],
  ["despachos", DespachosPage],
  ["historial", HistorialPage],
  ["solicitudesCambio", SolicitudesCambioPage],
  ["despachoDetalle", DespachoDetallePage],
  ["solicitudes", SolicitudesPage],
  ["planificacion", PlanificacionPage],
  ["recojos", RecojosPage],
  ["recojosProveedor", RecojosProveedorPage],
  ["mapa", MapaFlotaPage],
  ["flota", FlotaPage],
  ["kpis", KpisPortalPage],
  ["reglasKpi", KpiRulesPage],
  ["alertas", AlertasPortalPage],
  ["umbrales", UmbralesPortalPage],
  ["flotaMantenimientos", FlotaMantenimientoPage],
  ["flotaMantenimiento", FlotaMantenimientoPage],
  ["repartidores", RepartidoresPage],
  ["incidencias", IncidenciasPage],
  ["reclamos", ReclamosPage],
  ["reportes", ReportesPage],
  ["servicio", ServicioPage],
  ["planificacionKpi", PlanificacionKpiPage],
  ["calidad", CalidadPage],
  ["recojosRma", RecojosRmaPage],
  ["flotaRendimiento", FlotaRendimientoPage],
  ["zonas", ZonasPage],
  ["nivelesServicio", NivelesServicioPage],
  ["motivosIncidencia", MotivosIncidenciaPage],
  ["motivosReprogramacion", MotivosReprogramacionPage],
  ["tiposIncidenteVehiculo", TiposIncidenteVehiculoPage],
  ["usuarios", UsuariosPage],
  ["auditoria", AuditoriaPage],
  ["configuracion", ConfiguracionPage],
  ["parametros", ParametrosPage],
  // ROUTE_ANCHOR — no borres esta línea
] as const satisfies readonly (readonly [PortalRouteKey, ComponentType])[];
