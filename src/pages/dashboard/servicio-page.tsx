import { useMemo } from "react";

import { useNivelesServicio, useZonas } from "@/domains/catalogos";
import { ServicioTablero } from "@/domains/indicadores";

const CATALOGO_PARAMS = { page: 1, limit: 100 };

/** Servicio y promesas (ST-383.3, ES-383): OTD por cohorte de promesa, para coordinador y supervisor. */
export default function ServicioPage() {
  const zonas = useZonas(CATALOGO_PARAMS);
  const niveles = useNivelesServicio(CATALOGO_PARAMS);
  const opcionesZona = useMemo(() => zonas.data.map((z) => ({ id: z.id, nombre: z.name })), [zonas.data]);
  const opcionesNivel = useMemo(() => niveles.data.map((n) => ({ id: n.id, nombre: n.name })), [niveles.data]);
  return <ServicioTablero zonas={opcionesZona} niveles={opcionesNivel} />;
}
