/** Every kind of data antifaz masks. The marker of each value is `[TYPE_n]`. */
export const ENTITY_TYPES = [
  "PERSONA",
  "ORGANIZACION",
  "DIRECCION",
  "EMAIL",
  "TELEFONO",
  "DNI",
  "NIE",
  "PASAPORTE",
  "CIF",
  "CEDULA",
  "RUC",
  "NIT",
  "CUIT",
  "CURP",
  "RFC",
  "NSS",
  "TARJETA_SANITARIA",
  "IBAN",
  "CUENTA",
  "TARJETA",
  "MATRICULA",
  "REF_CATASTRAL",
  "EXPEDIENTE",
  "FECHA_NACIMIENTO",
  "URL",
  "IP",
] as const;

/** Built-in types, or any custom type the user adds ("PROYECTO", "CLIENTE"…). */
export type EntityType = (typeof ENTITY_TYPES)[number] | (string & {});

/** One value found in a text, before it is replaced by its marker. */
export interface Finding {
  start: number;
  end: number;
  type: EntityType;
  text: string;
  /** 0–1. A value that passes its check digit scores 1. */
  score: number;
  /** Which detector found it, shown in the equivalence table. */
  source: string;
  /** Set when the value is already known by the vault. */
  entityId?: number;
}

export function overlaps(a: Finding, b: Finding): boolean {
  return a.start < b.end && b.start < a.end;
}

export function length(f: Finding): number {
  return f.end - f.start;
}
