/** Nombres estables de los códigos históricos del catálogo de motivos de incidencia. */
const ETIQUETAS_MOTIVO: Readonly<Record<string, string>> = {
  "INC-CUST-ABSENT": "Cliente ausente",
  "INC-ADDR-INVALID": "Dirección inválida",
  "INC-PROD-DAMAGED": "Producto dañado",
  "INC-COMP-FAILURE": "Falla de empresa o vehículo",
  "INC-CUST-REJECTED": "Rechazo del paquete por el cliente",
  "INC-RECEIPT-DIFF": "Diferencia en recepción de almacén",
  VEHICLE_BREAKDOWN: "Avería del vehículo",
};

/** Convierte un código futuro o legado en una etiqueta legible sin tratarlo como HTML. */
export function etiquetaMotivoIncidencia(codigo: string): string {
  if (Object.prototype.hasOwnProperty.call(ETIQUETAS_MOTIVO, codigo)) return ETIQUETAS_MOTIVO[codigo];

  const texto = codigo.trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ").toLocaleLowerCase("es");
  if (!texto) return "Motivo sin especificar";
  return texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1);
}
