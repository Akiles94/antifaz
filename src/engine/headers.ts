// Spreadsheet and CSV columns whose whole content is personal data, recognised by their header.

import { normalize } from "../text.ts";

const HEADERS: ReadonlyArray<[string, readonly string[]]> = [
  ["EMAIL", ["email", "e-mail", "correo", "correo electronico", "mail"]],
  ["TELEFONO", ["telefono", "tel", "telf", "movil", "celular", "whatsapp", "fijo", "fax"]],
  [
    "DNI",
    ["dni", "nif", "dni/nie", "nif/nie", "documento", "documento de identidad", "doc identidad"],
  ],
  ["NIE", ["nie"]],
  [
    "CEDULA",
    [
      "cedula",
      "cedula de ciudadania",
      "cedula de identidad",
      "cc",
      "c c",
      "ci",
      "identificacion",
      "numero de identificacion",
      "clave de elector",
      "clave elector",
      "ine",
    ],
  ],
  ["CURP", ["curp"]],
  ["RFC", ["rfc"]],
  ["RUC", ["ruc"]],
  ["NIT", ["nit"]],
  ["CUIT", ["cuit", "cuil", "cdi", "cuit cuil", "cuil cuit"]],
  ["PASAPORTE", ["pasaporte"]],
  ["CIF", ["cif", "nif empresa", "cif/nif"]],
  [
    "NSS",
    ["nss", "n seguridad social", "numero seguridad social", "naf", "nuss", "afiliacion", "imss"],
  ],
  ["CUENTA", ["clabe", "clabe interbancaria", "cbu", "cvu", "cbu cvu", "alias", "alias cbu"]],
  ["IBAN", ["iban", "cuenta", "cuenta bancaria", "ccc", "n cuenta", "numero de cuenta"]],
  ["DIRECCION", ["direccion", "domicilio", "direccion postal", "calle", "codigo postal", "cp"]],
  [
    "FECHA_NACIMIENTO",
    ["fecha de nacimiento", "fecha nacimiento", "f nacimiento", "nacimiento", "f nac"],
  ],
  ["MATRICULA", ["matricula", "patente"]],
  [
    "ORGANIZACION",
    [
      "empresa",
      "razon social",
      "compania",
      "proveedor",
      "entidad",
      "organizacion",
      "denominacion social",
    ],
  ],
  [
    "PERSONA",
    [
      "nombre",
      "nombres",
      "apellido",
      "apellidos",
      "nombre y apellidos",
      "nombre completo",
      "apellidos y nombre",
      "cliente",
      "paciente",
      "empleado",
      "empleada",
      "trabajador",
      "trabajadora",
      "titular",
      "contacto",
      "persona de contacto",
      "responsable",
      "beneficiario",
      "alumno",
      "alumna",
      "estudiante",
      "usuario",
      "socio",
      "afiliado",
      "representante",
      "solicitante",
      "propietario",
      "inquilino",
      "arrendatario",
      "conductor",
      "medico",
      "comercial",
      "tutor",
      "padre",
      "madre",
    ],
  ],
];

export function typeFromHeader(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const n = normalize(header)
    .replace(/[_\-:#.º°]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  for (const [type, names] of HEADERS) {
    if (names.some((h) => n === h || n.startsWith(`${h} `) || n.endsWith(` ${h}`))) return type;
  }
  return undefined;
}
