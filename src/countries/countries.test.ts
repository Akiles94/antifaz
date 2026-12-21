import { describe, expect, it } from "vitest";
import type { Finding } from "../detect/finding.ts";
import { detectPatterns } from "../detect/patterns.ts";
import { detectPersons } from "../detect/persons.ts";
import { detectAddresses, detectOrganizations } from "../detect/places.ts";
import { Masker } from "../engine/masker.ts";
import { resolveOverlaps } from "../engine/resolve.ts";
import { processCsv } from "../formats/csv.ts";
import { Vault } from "../vault/vault.ts";
import { isValidCoNit } from "./colombia.ts";
import { isValidEcCedula, isValidEcRuc } from "./ecuador.ts";
import { PACKS } from "./index.ts";

/** The values of one type once overlaps are resolved, as the engine does before it masks. */
const found = (fs: Finding[], type: string): string[] =>
  resolveOverlaps(fs)
    .filter((f) => f.type === type)
    .map((f) => f.text);

/** What a text becomes, and what was found, with a vault of its own. */
const mask = (text: string): { text: string; found: string[] } => {
  const r = new Masker(new Vault()).mask(text);
  return { text: r.text, found: r.findings.map((f) => f.text) };
};

describe("packs", () => {
  it("lists every pack once, with the shared rules first", () => {
    expect(PACKS.map((p) => p.id)).toEqual(["LATAM", "EC", "CO", "MX", "AR"]);
  });
});

describe("check digits", () => {
  it("validates an Ecuadorian cédula: province, type digit and modulo 10", () => {
    expect(isValidEcCedula("1710034065")).toBe(true);
    expect(isValidEcCedula("171003406-5")).toBe(true);
    expect(isValidEcCedula("1710034066")).toBe(false); // wrong check digit
    expect(isValidEcCedula("2510034065")).toBe(false); // province 25 does not exist
    expect(isValidEcCedula("1760034065")).toBe(false); // third digit 6 is a public body
    expect(isValidEcCedula("171003406")).toBe(false); // too short
  });

  it("validates an Ecuadorian RUC of a person, a private company and a public body", () => {
    expect(isValidEcRuc("1708452196001")).toBe(true); // a person: cédula + 001
    expect(isValidEcRuc("1790011674001")).toBe(true); // private company, third digit 9
    expect(isValidEcRuc("1760013210001")).toBe(true); // public body, third digit 6
    expect(isValidEcRuc("1790011675001")).toBe(false); // wrong check digit
    expect(isValidEcRuc("1708452196000")).toBe(false); // establishment 000 does not exist
    expect(isValidEcRuc("1770011674001")).toBe(false); // third digit 7 is no kind of RUC
  });

  it("validates a Colombian NIT with the DIAN check digit", () => {
    expect(isValidCoNit("800.197.268-4")).toBe(true);
    expect(isValidCoNit("890903938-8")).toBe(true);
    expect(isValidCoNit("901.234.567-7")).toBe(true);
    expect(isValidCoNit("800.197.268-5")).toBe(false);
    expect(isValidCoNit("12-3")).toBe(false);
  });
});

describe("identifiers", () => {
  it("finds a valid cédula and RUC by themselves, and ignores invalid or look-alike numbers", () => {
    const fs = detectPatterns("1708452196, 1792345618001, 1708452197, 3001234567 y 9876543210");
    expect(found(fs, "CEDULA")).toEqual(["1708452196"]);
    expect(found(fs, "RUC")).toEqual(["1792345618001"]);
  });

  it("finds a cédula after its label, in every way Colombians and Ecuadorians write it", () => {
    const text = [
      "cédula de ciudadanía número 1.012.345.678 de Bogotá",
      "C.C. 71.234.567 de Medellín",
      "con c.c. 79.456.123 y su esposa",
      "T.I. 1.098.765.432 de la menor",
      "cédula de extranjería No. 123456",
      "Cédula: 170845219-6",
      "mi cédula es la 1012345678",
      "cédula 79 123 456",
    ].join("\n");
    expect(found(detectPatterns(text), "CEDULA")).toEqual([
      "1.012.345.678",
      "71.234.567",
      "79.456.123",
      "1.098.765.432",
      "123456",
      "170845219-6",
      "1012345678",
      "79 123 456",
    ]);
  });

  it("does not take other things after the word cédula for one", () => {
    const fs = detectPatterns(
      "Obtuvo la cédula de habitabilidad 2023. Cédula, celular 3001234567.",
    );
    expect(found(fs, "CEDULA")).toEqual([]);
  });

  it("finds a RUC and a NIT after their label, even with a wrong check digit or none", () => {
    const fs = detectPatterns(
      "RUC: 0991873244001. RUC No. 1792345619001. NIT 900.812.345. NIT: 900812345-9",
    );
    expect(found(fs, "RUC")).toEqual(["0991873244001", "1792345619001"]);
    expect(found(fs, "NIT")).toEqual(["900.812.345", "900812345-9"]);
  });

  it("finds a NIT by itself only when its check digit fits", () => {
    expect(found(detectPatterns("La empresa 900812345-5 factura"), "NIT")).toEqual(["900812345-5"]);
    expect(found(detectPatterns("Factura 900812345-6"), "NIT")).toEqual([]);
  });

  it("finds the case numbers of both countries", () => {
    const fs = detectPatterns(
      "Juicio 17230-2023-01234. Causa 09332-2022-00123G. Radicado 11001310300120250012300. Rad. 11001-31-03-001-2023-00123-00. Radicado: 2023-00123-00",
    );
    expect(found(fs, "EXPEDIENTE")).toEqual(
      expect.arrayContaining([
        "17230-2023-01234",
        "09332-2022-00123G",
        "11001310300120250012300",
        "11001-31-03-001-2023-00123-00",
        "2023-00123-00",
      ]),
    );
  });

  it("finds a Colombian property registration after its label", () => {
    const fs = detectPatterns(
      "matrícula inmobiliaria No. 50C-1234567 y folio de matrícula 001-123456",
    );
    expect(found(fs, "REF_CATASTRAL")).toEqual(["50C-1234567", "001-123456"]);
  });

  it("finds accounts by their label, with or without the bank in between", () => {
    const fs = detectPatterns(
      "cuenta de ahorros No. 2201234567; cuenta corriente Bancolombia número 12345678901; cuenta de ahorros del Banco Davivienda No. 0123456789",
    );
    expect(found(fs, "CUENTA")).toEqual(["2201234567", "12345678901", "0123456789"]);
  });

  it("finds plates only next to the word 'placa' or a vehicle", () => {
    expect(found(detectPatterns("placa PBA-4821, la moto de placa ABC12D"), "MATRICULA")).toEqual([
      "PBA-4821",
      "ABC12D",
    ]);
    expect(found(detectPatterns("El código PBA-4821 es de un lote"), "MATRICULA")).toEqual([]);
  });

  it("finds a passport of the form letter and digits", () => {
    expect(found(detectPatterns("Pasaporte: A1234567"), "PASAPORTE")).toEqual(["A1234567"]);
  });
});

describe("phones", () => {
  it("finds Ecuadorian mobiles and landlines", () => {
    const fs = detectPatterns(
      "099 123 4567, 0991234567, 0991 234 567, +593 99 123 4567, (02) 234-5678, 04-2345678, teléfono 022345678",
    );
    expect(found(fs, "TELEFONO")).toEqual(
      expect.arrayContaining([
        "099 123 4567",
        "0991234567",
        "0991 234 567",
        "+593 99 123 4567",
        "(02) 234-5678",
        "022345678",
        "04-2345678",
      ]),
    );
  });

  it("takes an Ecuadorian landline without separators only next to a phone word", () => {
    expect(found(detectPatterns("el lote 022345678 llegó"), "TELEFONO")).toEqual([]);
  });

  it("finds Colombian mobiles and landlines", () => {
    const fs = detectPatterns(
      "300 123 4567, 3109876543, +57 301 555 0123, (601) 234 5678, 604 321 4567",
    );
    expect(found(fs, "TELEFONO")).toEqual(
      expect.arrayContaining([
        "300 123 4567",
        "3109876543",
        "+57 301 555 0123",
        "(601) 234 5678",
        "604 321 4567",
      ]),
    );
  });

  it("does not take amounts, dates or times for phones", () => {
    const fs = detectPatterns(
      "Valor $ 3.500.000.000, IVA 1.234.567,89 pesos, el 12/03/2025 a las 10:15, artículo 54.2, son las 3 123.",
    );
    expect(found(fs, "TELEFONO")).toEqual([]);
  });
});

describe("addresses", () => {
  const addresses = (text: string): string[] => found(detectAddresses(text), "DIRECCION");

  it("finds Quito's grid with its cross street, and Guayaquil's blocks and plots", () => {
    expect(
      addresses(
        "Av. Amazonas N24-123 y Colón, y la Av. 6 de Diciembre N33-42 y Bosmediano, y Calle Sucre Oe3-45 y Bolívar.",
      ),
    ).toEqual([
      "Av. Amazonas N24-123 y Colón",
      "Av. 6 de Diciembre N33-42 y Bosmediano",
      "Calle Sucre Oe3-45 y Bolívar",
    ]);
    expect(addresses("Cdla. Kennedy Norte, Mz. 105 Solar 4, de esta ciudad")).toEqual([
      "Cdla. Kennedy Norte, Mz. 105 Solar 4",
    ]);
    expect(addresses("Manzana F Villa 12")).toEqual(["Manzana F Villa 12"]);
  });

  it("keeps the cross street of a numbered address", () => {
    expect(addresses("Av. 9 de Octubre 1234 y Pichincha, Guayaquil")).toEqual([
      "Av. 9 de Octubre 1234 y Pichincha",
    ]);
    expect(addresses("Av. Remigio Crespo 3-45 y Roberto Crespo.")).toEqual([
      "Av. Remigio Crespo 3-45 y Roberto Crespo",
    ]);
  });

  it("does not take a second avenue for the cross street of the first", () => {
    expect(addresses("Av. 9 de Julio 1000 y Av. de Mayo 500")).toEqual([
      "Av. 9 de Julio 1000",
      "Av. de Mayo 500",
    ]);
  });

  it("finds the grid addresses of Colombian cities, with their orientation and unit", () => {
    expect(
      addresses(
        "Calle 72 # 10-34. Carrera 7 # 71-21 Torre B Oficina 1201. Cra. 15 A Bis # 120-22 Sur. Cl. 100 No. 8A-55 Piso 9. Calle 10 Sur # 43A-20 Apartamento 502.",
      ),
    ).toEqual([
      "Calle 72 # 10-34",
      "Carrera 7 # 71-21 Torre B Oficina 1201",
      "Cra. 15 A Bis # 120-22 Sur",
      "Cl. 100 No. 8A-55 Piso 9",
      "Calle 10 Sur # 43A-20 Apartamento 502",
    ]);
    expect(addresses("queda en la Carrera 7 con Calle 72")).toEqual(["Carrera 7 con Calle 72"]);
  });

  it("does not take a street named by its number for an address", () => {
    expect(
      addresses("La calle 72 es muy transitada, como la Carrera 7 Sur y la Avenida 68."),
    ).toEqual([]);
    expect(
      addresses("por la Carrera Séptima y la Avenida Caracas hasta la Plaza de Bolívar"),
    ).toEqual([]);
  });

  it("finds six-digit postal codes after their label", () => {
    expect(addresses("Código postal: 110111. C.P. 170135. CP 46004")).toEqual([
      "110111",
      "170135",
      "46004",
    ]);
  });
});

describe("companies", () => {
  const orgs = (text: string): string[] => found(detectOrganizations(text), "ORGANIZACION");

  it("finds the legal forms of Ecuador and Colombia, whole", () => {
    expect(
      orgs(
        "Salud Vital S.A.S., Verde Vivo S.A.S. BIC, Distribuidora Andina Ltda., Comercializadora Andes Verdes Cía. Ltda., INVERSIONES GIRALDO & CÍA. S.C.A. y Acueducto del Sur E.S.P.",
      ),
    ).toEqual(
      expect.arrayContaining([
        "Salud Vital S.A.S.",
        "Verde Vivo S.A.S. BIC",
        "Distribuidora Andina Ltda.",
        "Comercializadora Andes Verdes Cía. Ltda.",
        "INVERSIONES GIRALDO & CÍA. S.C.A.",
        "Acueducto del Sur E.S.P.",
      ]),
    );
  });

  it("still reads a Spanish S.A. as a Spanish S.A.", () => {
    expect(orgs("Contrató con Reformas Bizkaia Integral, S.A. el servicio")).toEqual([
      "Reformas Bizkaia Integral, S.A.",
    ]);
  });

  it("does not take the Spanish 'C.A.' (comunidad autónoma) for a company, but reads 'Pronaplast C.A.'", () => {
    expect(orgs("Hacienda de la C.A. y el Gobierno de la C.A. de Madrid")).toEqual([]);
    expect(orgs("Contrató con Pronaplast C.A. y con Ecuatoriana de Aceros C.A.")).toEqual([
      "Pronaplast C.A.",
      "Ecuatoriana de Aceros C.A.",
    ]);
  });

  it("does not take a shopping centre for a company", () => {
    expect(orgs("en el Centro Comercial El Poblado")).toEqual([]);
    expect(orgs("Comercial Andes Verdes vende")).toEqual(["Comercial Andes Verdes"]);
  });

  it("gives 'Salud Vital' and 'Salud Vital S.A.S.' the same marker", () => {
    const r = mask("Salud Vital S.A.S. negó el servicio. Salud Vital respondió tarde.");
    expect(r.text).toBe("[ORGANIZACION_1] negó el servicio. [ORGANIZACION_1] respondió tarde.");
  });
});

describe("people", () => {
  const people = (text: string): string[] => found(detectPersons(text), "PERSONA");

  it("finds names after the titles and labels of Latin American documents", () => {
    expect(people("el Abg. Diego Andrade Cevallos y la Econ. Patricia Loor Zambrano")).toEqual([
      "Diego Andrade Cevallos",
      "Patricia Loor Zambrano",
    ]);
    expect(people("Apellidos y nombres: ANDRADE CEVALLOS DIEGO FERNANDO")).toEqual([
      "ANDRADE CEVALLOS DIEGO FERNANDO",
    ]);
    expect(people("Accionante: Juan Camilo Ríos Gómez")).toEqual(["Juan Camilo Ríos Gómez"]);
  });

  it("knows the given names and surnames of both countries", () => {
    expect(people("Hablé con Yeison Bedoya y con Mayra Villacís ayer.")).toEqual([
      "Yeison Bedoya",
      "Mayra Villacís",
    ]);
  });

  it("does not take a salutation to a court for a person, but still masks a surname Juez", () => {
    expect(people("SEÑOR JUEZ CIVIL MUNICIPAL (REPARTO). Señora Magistrada:")).toEqual([]);
    expect(people("Habló Carlos Juez ayer.")).toEqual(["Carlos Juez"]);
  });

  it("does not take towns of either country for a person", () => {
    expect(people("Viajó de Ambato a Riobamba, y de Cali a Pereira y Manizales.")).toEqual([]);
  });
});

describe("a whole document", () => {
  const document = `Yo, Juan Camilo Ríos Gómez, C.C. 1.012.345.678 de Bogotá, residente en la Carrera 7 # 71-21 Torre B,
celular 300 123 4567, contra Salud Vital S.A.S., NIT 901.234.567-7. Radicado 11001310300120250012300.`;

  it("masks every identifier, keeps the context and restores it all", () => {
    const vault = new Vault();
    const masked = new Masker(vault).mask(document).text;
    for (const secret of [
      "Juan Camilo",
      "1.012.345.678",
      "71-21",
      "300 123 4567",
      "Salud Vital",
      "901.234.567-7",
      "11001310300120250012300",
    ]) {
      expect(masked).not.toContain(secret);
    }
    expect(masked).toContain("Bogotá");
    expect(masked).toMatch(/\[CEDULA_1\]/u);
    expect(masked).toMatch(/\[NIT_1\]/u);
    expect(vault.restore(masked).text).toBe(document);
  });

  it("masks only the types it is asked to", () => {
    const text = new Masker(new Vault(), { types: ["NIT"] }).mask(document).text;
    expect(text).toContain("[NIT_1]");
    expect(text).toContain("1.012.345.678");
  });

  it("restores a marker the AI writes in another spelling: [CEDULA 1], cedula_1", () => {
    const vault = new Vault();
    new Masker(vault).mask("C.C. 1.012.345.678 de Bogotá");
    expect(vault.restore("Su [CEDULA 1] y su cedula_1").text).toBe(
      "Su 1.012.345.678 y su 1.012.345.678",
    );
  });
});

describe("spreadsheets", () => {
  it("types a column by its header: a Colombian cédula has no check digit to find it by", () => {
    const masker = new Masker(new Vault());
    const out = processCsv(
      "Cédula;Cliente;Celular;NIT\n79456123;Sebastián Montoya;3109876543;900812345\n",
      (text, header) => masker.replacements(text, "clientes.csv", header),
    );
    expect(out).toBe("Cédula;Cliente;Celular;NIT\n[CEDULA_1];[PERSONA_1];[TELEFONO_1];[NIT_1]\n");
  });
});
