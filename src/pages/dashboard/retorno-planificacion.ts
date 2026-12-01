import { portalHref } from "@/config/portal-routes";

const ORIGEN_LOCAL = "https://delivery-dispatch.invalid";
const RUTA_PLANIFICACION = portalHref("planificacionKpi");

/** Solo acepta retorno a este dashboard dentro del portal; evita rutas externas o manipuladas. */
export function recuperarRutaPlanificacion(valor: string | null): string | null {
  if (!valor) return null;
  try {
    const destino = new URL(valor, ORIGEN_LOCAL);
    if (destino.origin !== ORIGEN_LOCAL || destino.pathname !== RUTA_PLANIFICACION) return null;
    return destino.pathname + destino.search + destino.hash;
  } catch {
    return null;
  }
}
