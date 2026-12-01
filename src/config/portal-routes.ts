import { ROLES, type RoleId } from "@/config/roles";

const BOTH = [ROLES.COORDINADOR, ROLES.SUPERVISOR] as const;
const COORDINATOR = [ROLES.COORDINADOR] as const;
const SUPERVISOR = [ROLES.SUPERVISOR] as const;
const ADMIN = [ROLES.ADMIN] as const;
const USER_READERS = [ROLES.ADMIN, ROLES.COORDINADOR] as const;
const KPI_RULE_READERS = [ROLES.ADMIN, ROLES.COORDINADOR, ROLES.SUPERVISOR] as const;

interface PortalRoute {
  path: string;
  roles: readonly RoleId[];
}

/** Rutas del panel y sus permisos. El router y el menú consumen este registro. */
export const PORTAL_ROUTES = {
  tablero: { path: "tablero", roles: BOTH },
  despachos: { path: "despachos", roles: BOTH },
  historial: { path: "historial", roles: COORDINATOR },
  solicitudesCambio: { path: "solicitudes-cambio", roles: COORDINATOR },
  despachoDetalle: { path: "despachos/:id", roles: BOTH },
  solicitudes: { path: "solicitudes", roles: COORDINATOR },
  planificacion: { path: "planificacion", roles: COORDINATOR },
  recojos: { path: "recojos", roles: COORDINATOR },
  recojosProveedor: { path: "recojos-proveedor", roles: COORDINATOR },
  mapa: { path: "mapa", roles: BOTH },
  flota: { path: "flota", roles: SUPERVISOR },
  kpis: { path: "kpis", roles: SUPERVISOR },
  reglasKpi: { path: "configuracion/kpis", roles: KPI_RULE_READERS },
  alertas: { path: "alertas", roles: SUPERVISOR },
  umbrales: { path: "umbrales", roles: SUPERVISOR },
  // Historial de toda la flota (ST-64.2). Desde un vehículo se entra por la ruta con :id, que abre este
  // mismo historial con ese vehículo ya filtrado.
  flotaMantenimientos: { path: "flota/mantenimiento", roles: SUPERVISOR },
  flotaMantenimiento: { path: "flota/:id/mantenimiento", roles: SUPERVISOR },
  repartidores: { path: "repartidores", roles: COORDINATOR },
  incidencias: { path: "incidencias", roles: COORDINATOR },
  // Bandeja de reclamos del CRM (ST-45.3): el back deja leer y trabajar a coordinador y supervisor.
  reclamos: { path: "reclamos", roles: BOTH },
  reportes: { path: "reportes", roles: BOTH },
  // Dashboard Servicio y promesas (ST-383.3): el back de OTD responde a coordinador y supervisor.
  servicio: { path: "reportes/servicio", roles: BOTH },
  // Dashboard de cobertura de Planificación al corte (ST-384.3): API de coordinador y supervisor.
  planificacionKpi: { path: "reportes/planificacion", roles: BOTH },
  // Dashboard Calidad (ST-385.3): el back de incidencias de ejecución responde a coordinador y supervisor.
  calidad: { path: "reportes/calidad", roles: BOTH },
  // Dashboard Recojos y devoluciones (ST-387.3): KPI 6 y 7 responden a coordinador y supervisor.
  recojosRma: { path: "reportes/recojos-rma", roles: BOTH },
  flotaRendimiento: { path: "flota-rendimiento", roles: BOTH },
  zonas: { path: "catalogos/zonas", roles: COORDINATOR },
  nivelesServicio: { path: "catalogos/niveles-servicio", roles: COORDINATOR },
  motivosIncidencia: { path: "catalogos/motivos-incidencia", roles: COORDINATOR },
  motivosReprogramacion: { path: "catalogos/motivos-reprogramacion", roles: COORDINATOR },
  tiposIncidenteVehiculo: { path: "catalogos/tipos-incidente-vehiculo", roles: COORDINATOR },
  usuarios: { path: "usuarios", roles: USER_READERS },
  // El back (GET /audit/admin-events) es @AdminOnly: solo admin y root (ES-70).
  auditoria: { path: "auditoria", roles: ADMIN },
  configuracion: { path: "configuracion", roles: [ROLES.ADMIN, ROLES.COORDINADOR, ROLES.SUPERVISOR] },
  // Ruta anterior del formulario operativo; se conserva para enlaces existentes.
  parametros: { path: "configuracion/parametros", roles: COORDINATOR },
  // PORTAL_ROUTE_ANCHOR — no borres esta línea
} as const satisfies Record<string, PortalRoute>;

export type PortalRouteKey = keyof typeof PORTAL_ROUTES;

export function portalHref(key: PortalRouteKey): string {
  return `/app/${PORTAL_ROUTES[key].path}`;
}

/** El supervisor inicia en el mapa; el administrador en Usuarios. */
export function portalHomeHref(roleId: number): string {
  if (roleId === ROLES.SUPERVISOR) return portalHref("mapa");
  return portalHref(roleId === ROLES.ADMIN ? "usuarios" : "tablero");
}
