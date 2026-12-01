import { portalHref } from "@/config/portal-routes";

const ORIGEN_LOCAL = "https://delivery-dispatch.invalid";
const RUTA_PLANIFICACION = portalHref("planificacionKpi");
const RUTAS_DASHBOARD = [
  { ruta: RUTA_PLANIFICACION, etiqueta: "Planificación" },
  { ruta: portalHref("calidad"), etiqueta: "Calidad" },
  { ruta: portalHref("recojosRma"), etiqueta: "Recojos y RMA" },
] as const;

/** Solo acepta rutas locales de dashboards conocidos; evita redirecciones externas o rutas manipuladas. */
export function recuperarRetornoDashboard(valor: string | null): { ruta: string; etiqueta: string } | null {
  if (!valor) return null;
  try {
    const destino = new URL(valor, ORIGEN_LOCAL);
    if (destino.origin !== ORIGEN_LOCAL) return null;
    const ruta = RUTAS_DASHBOARD.find((opcion) => opcion.ruta === destino.pathname);
    if (!ruta) return null;
    return { ruta: destino.pathname + destino.search + destino.hash, etiqueta: ruta.etiqueta };
  } catch {
    return null;
  }
}

/** Compatibilidad para los enlaces de Planificación existentes. */
export function recuperarRutaPlanificacion(valor: string | null): string | null {
  const retorno = recuperarRetornoDashboard(valor);
  return retorno?.etiqueta === "Planificación" ? retorno.ruta : null;
}
