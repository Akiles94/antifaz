import { describe, expect, it } from "vitest";
import type { Finding } from "../detect/finding.ts";
import { detectPatterns } from "../detect/patterns.ts";
import { detectPersons } from "../detect/persons.ts";
import { detectAddresses, detectOrganizations } from "../detect/places.ts";
import { Masker } from "../engine/masker.ts";
import { resolveOverlaps } from "../engine/resolve.ts";
import { processCsv } from "../formats/csv.ts";
import { Vault } from "../vault/vault.ts";
import { isValidClabe, isValidCurp, isValidImss, isValidRfc } from "./mexico.ts";

/** The values of one type once overlaps are resolved, as the engine does before it masks. */
const found = (fs: Finding[], type: string): string[] =>
  resolveOverlaps(fs)
    .filter((f) => f.type === type)
    .map((f) => f.text);

const patterns = (text: string, type: string): string[] => found(detectPatterns(text), type);

describe("Mexican check digits", () => {
  it("validates a CURP: shape, birth date and check digit", () => {
    expect(isValidCurp("HEGG560427MVZRRL04")).toBe(true); // the example in RENAPO's documentation
    expect(isValidCurp("GOHM850312HJCMRN05")).toBe(true);
    expect(isValidCurp("gohm850312hjcmrn05")).toBe(true);
    expect(isValidCurp("GOHM850312HJCMRN06")).toBe(false); // wrong check digit
    expect(isValidCurp("GOHM850230HJCMRN04")).toBe(false); // 30 February
    expect(isValidCurp("GOHM850312HJCMRN0")).toBe(false); // too short
  });

  it("validates an RFC of a person and of a company, and refuses the generic ones", () => {
    expect(isValidRfc("GOHM8503121A8")).toBe(true); // a person: 13 characters
    expect(isValidRfc("SAT970701NN3")).toBe(true); // a company: 12 characters
    expect(isValidRfc("gohm-850312-1a8")).toBe(true);
    expect(isValidRfc("CME000229AB5")).toBe(true); // 29 February 2000 exists
    expect(isValidRfc("GOHM8503121A9")).toBe(false); // wrong check digit
    expect(isValidRfc("GOHM850230118")).toBe(false); // 30 February
    expect(isValidRfc("XAXX010101000")).toBe(false); // public in general
  });

  it("validates a CLABE and an IMSS number", () => {
    expect(isValidClabe("012180001234567899")).toBe(true);
    expect(isValidClabe("646180110400000007")).toBe(true);
    expect(isValidClabe("032 180 00011835971 9")).toBe(true);
    expect(isValidClabe("012180001234567898")).toBe(false);
    expect(isValidClabe("01218000123456789")).toBe(false);
    expect(isValidImss("42817590344")).toBe(true);
    expect(isValidImss("42817590345")).toBe(false);
  });
});

describe("Mexican identifiers", () => {
  it("finds a CURP, an RFC and a CLABE by themselves", () => {
    const text =
      "GOHM850312HJCMRN05, GOHM8503121A8, CME1503128A2 y 012180001234567899 en el expediente";
    expect(patterns(text, "CURP")).toEqual(["GOHM850312HJCMRN05"]);
    expect(patterns(text, "RFC")).toEqual(["GOHM8503121A8", "CME1503128A2"]);
    expect(patterns(text, "CUENTA")).toEqual(["012180001234567899"]);
  });

  it("ignores look-alikes: wrong check digit, impossible dates, generic RFCs, random digits", () => {
    const text =
      "GOHM8503121A9 GOHM8513121A8 XAXX010101000 ABC123456XYZ 012180001234567898 123456789012345678";
    expect(patterns(text, "RFC")).toEqual([]);
    expect(patterns(text, "CUENTA")).toEqual([]);
  });

  it("finds an RFC written with separators or in lower case", () => {
    expect(patterns("rfc gohm-850312-1a8 y GOHM 850312 1A8", "RFC")).toEqual([
      "gohm-850312-1a8",
      "GOHM 850312 1A8",
    ]);
  });

  it("finds an RFC and a CURP after their label even when they are mistyped or cut short", () => {
    const text =
      "RFC: GOHM8503121A9. R.F.C. GOHM850312. CURP: GOHM850312HJCMRN06. RFC XAXX010101000";
    expect(patterns(text, "RFC")).toEqual(["GOHM8503121A9", "GOHM850312"]);
    expect(patterns(text, "CURP")).toEqual(["GOHM850312HJCMRN06"]);
  });

  it("finds a CLABE in groups and after its label", () => {
    const text =
      "CLABE: 012180001234567899, 012 180 00123456789 9 y cuenta CLABE interbancaria 012180001234567890";
    expect(patterns(text, "CUENTA")).toEqual([
      "012180001234567899",
      "012 180 00123456789 9",
      "012180001234567890",
    ]);
  });

  it("finds an IMSS number only next to its label", () => {
    expect(patterns("NSS 42817590344 y número de seguridad social: 4281 75 9034 4", "NSS")).toEqual(
      ["42817590344", "4281 75 9034 4"],
    );
    expect(patterns("Folio 42817590344 del pedido", "NSS")).toEqual([]);
  });

  it("finds the voter key and the professional licence as identity numbers", () => {
    const text = "clave de elector GMHRMG85031214H300; cédula profesional No. 4567890";
    expect(patterns(text, "CEDULA")).toEqual(["GMHRMG85031214H300", "4567890"]);
  });
});

describe("Mexican phones and plates", () => {
  it("finds the usual ways of writing a phone, and the +52 form", () => {
    const text =
      "55 1234 5678, (33) 3123-4567, 81-1234-5678, 55 12 34 56 78, (442) 123 4567, 722-123-4567, +52 55 1234 5678, +52 1 33 3123 4567";
    expect(patterns(text, "TELEFONO")).toEqual([
      "55 1234 5678",
      "(33) 3123-4567",
      "81-1234-5678",
      "55 12 34 56 78",
      "(442) 123 4567",
      "722-123-4567",
      "+52 55 1234 5678",
      "+52 1 33 3123 4567",
    ]);
  });

  it("does not take amounts or other numbers for phones", () => {
    expect(patterns("Total 1 234 567 8901 pesos; folio 2024 55 1234", "TELEFONO")).toEqual([]);
  });

  it("leaves toll-free numbers of businesses alone", () => {
    expect(patterns("Llame al 800 123 4567 o al (900) 123-4567", "TELEFONO")).toEqual([]);
  });

  it("does not take the word in a marker for the context of the next plate", () => {
    const text =
      "Placas ABC-123-D, ABC-12-34 y 123-ABC. El lote nuevo de piezas del almacén central trae el código ABC-98-76.";
    const r = new Masker(new Vault()).mask(text);
    expect(r.text).toBe(
      "Placas [MATRICULA_1], [MATRICULA_2] y [MATRICULA_3]. El lote nuevo de piezas del almacén central trae el código ABC-98-76.",
    );
    expect(new Masker(new Vault()).mask(r.text).text).toBe(r.text);
  });

  it("finds plates only next to 'placas' or a vehicle", () => {
    expect(patterns("Placas ABC-123-D del automóvil y la camioneta A12-BCD", "MATRICULA")).toEqual([
      "ABC-123-D",
      "A12-BCD",
    ]);
    expect(patterns("El lote ABC-123-D llegó", "MATRICULA")).toEqual([]);
  });
});

describe("Mexican case numbers", () => {
  it("finds amparo, toca and criminal case numbers after their label", () => {
    const text =
      "JUICIO DE AMPARO INDIRECTO 1234/2024, amparo directo 56/2023, toca 456/2023-II, causa penal 12/2024 y Juicio Ordinario Civil 345/2022";
    expect(patterns(text, "EXPEDIENTE")).toEqual([
      "1234/2024",
      "56/2023",
      "456/2023-II",
      "12/2024",
      "345/2022",
    ]);
  });

  it("finds an investigation file, including the part after the space", () => {
    const text = "carpeta de investigación FGJCDMX/CUH-3/UI-2 C/D/01234/05-2024, en trámite";
    expect(patterns(text, "EXPEDIENTE")).toEqual(["FGJCDMX/CUH-3/UI-2 C/D/01234/05-2024"]);
  });

  it("does not take a number after the word 'amparo' for a case", () => {
    expect(patterns("Se acogió al amparo 3 veces; toca 5 puntos", "EXPEDIENTE")).toEqual([]);
  });
});

describe("Mexican addresses", () => {
  const addresses = (text: string): string[] => found(detectAddresses(text), "DIRECCION");

  it("finds a whole address: street, unit, colonia, alcaldía and postal code", () => {
    expect(
      addresses(
        "vive en Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, Alcaldía Benito Juárez, C.P. 03100, Ciudad de México.",
      ),
    ).toEqual([
      "Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, Alcaldía Benito Juárez, C.P. 03100",
    ]);
  });

  it("finds the streets and ways of numbering of other cities", () => {
    expect(
      addresses(
        "Calle Hidalgo No. 45, entre Juárez y Morelos, Col. Centro. Blvd. Manuel Ávila Camacho 40, Piso 12, Col. Lomas de Chapultepec, C.P. 11000. Privada de los Pinos #12-B, Fracc. Las Palmas, Municipio de Zapopan. Eje Central Lázaro Cárdenas s/n.",
      ),
    ).toEqual([
      "Calle Hidalgo No. 45, entre Juárez y Morelos, Col. Centro",
      "Blvd. Manuel Ávila Camacho 40, Piso 12, Col. Lomas de Chapultepec, C.P. 11000",
      "Privada de los Pinos #12-B, Fracc. Las Palmas, Municipio de Zapopan",
      "Eje Central Lázaro Cárdenas s/n",
    ]);
  });

  it("finds a block and a plot with their colonia", () => {
    expect(addresses("Mz. 5 Lt. 12, Col. Santa María, C.P. 66220")).toEqual([
      "Mz. 5 Lt. 12, Col. Santa María, C.P. 66220",
    ]);
  });

  it("takes any five digits after a postal code label, as Mexican ones go up to 99998", () => {
    expect(addresses("C.P. 66220, código postal 97000 y CP 03100")).toEqual([
      "66220",
      "97000",
      "03100",
    ]);
  });

  it("needs a street name, or a number with its mark: 'calle 5 de 6' is no address", () => {
    expect(addresses("El eje 5 de 6 del informe y la calle 5 de 6 de la tabla.")).toEqual([]);
    expect(addresses("Calle 60 No. 500, Col. Centro y Eje 5 Norte #123")).toEqual([
      "Calle 60 No. 500, Col. Centro",
      "Eje 5 Norte #123",
    ]);
  });

  it("stops at the end of the sentence and keeps the next one apart", () => {
    expect(addresses("Vive en Calle Hidalgo 45, Col. Centro. Juan Pérez la visita.")).toEqual([
      "Calle Hidalgo 45, Col. Centro",
    ]);
  });

  it("does not take a street without a number, or a colonia alone, for an address", () => {
    expect(addresses("Paseo de la Reforma, la Avenida Insurgentes y el Periférico.")).toEqual([]);
  });
});

describe("Mexican companies and people", () => {
  const orgs = (text: string): string[] => found(detectOrganizations(text), "ORGANIZACION");
  const people = (text: string): string[] => found(detectPersons(text), "PERSONA");

  it("finds the legal forms of Mexico, whole", () => {
    expect(
      orgs(
        "Distribuidora Azteca, S.A. de C.V., Servicios Integrales S. de R.L. de C.V., Grupo Nova S.A.P.I. de C.V., Embotelladora Sol S.A.B. de C.V., Banco Azul SA DE CV, EMBOTELLADORA DEL NORTE, S.A. DE C.V. y Fundación Casa Hogar A.C.",
      ),
    ).toEqual(
      expect.arrayContaining([
        "Distribuidora Azteca, S.A. de C.V.",
        "Servicios Integrales S. de R.L. de C.V.",
        "Grupo Nova S.A.P.I. de C.V.",
        "Embotelladora Sol S.A.B. de C.V.",
        "Banco Azul SA DE CV",
        "EMBOTELLADORA DEL NORTE, S.A. DE C.V.",
        "Fundación Casa Hogar A.C.",
      ]),
    );
  });

  it("does not take 'a. C.' or '500 A.C.' (before Christ) for a company", () => {
    expect(orgs("En el siglo V A.C. y hacia el 500 A.C. nació")).toEqual([]);
  });

  it("reads two Mexican companies joined by 'y' as two", () => {
    expect(
      orgs("Fundación Casa Hogar A.C. y Servicios Integrales S. de R.L. de C.V. firmaron."),
    ).toEqual(["Fundación Casa Hogar A.C.", "Servicios Integrales S. de R.L. de C.V."]);
  });

  it("gives 'Distribuidora Azteca' and its S.A. de C.V. name the same marker", () => {
    const r = new Masker(new Vault()).mask(
      "Distribuidora Azteca, S.A. de C.V. firmó. Distribuidora Azteca pagó.",
    );
    expect(r.text).toBe("[ORGANIZACION_1] firmó. [ORGANIZACION_1] pagó.");
  });

  it("does not take the end of a phone number before a company for the start of its name", () => {
    expect(
      orgs("su teléfono (55) 5123-4567. Embotelladora del Norte, S.A. de C.V. le paga"),
    ).toEqual(["Embotelladora del Norte, S.A. de C.V."]);
    expect(orgs("Pedido número 20231. Hnos. García, S.L. envía hoy.")).toEqual([
      "Hnos. García, S.L.",
    ]);
    expect(orgs("Trabaja en 3M España S.A. desde 2019.")).toEqual(["3M España S.A."]);
  });

  it("keeps a Spanish S.A. as it was", () => {
    expect(orgs("Contrató con Reformas Bizkaia Integral, S.A. el servicio")).toEqual([
      "Reformas Bizkaia Integral, S.A.",
    ]);
  });

  it("finds names after Mexican titles and labels, and knows Mexican names", () => {
    expect(people("Quejoso: Cuauhtémoc Villaseñor Zepeda")).toEqual([
      "Cuauhtémoc Villaseñor Zepeda",
    ]);
    expect(people("el ciudadano Ricardo Treviño Garza y la Dip. Xóchitl Quezada Olvera")).toEqual([
      "Ricardo Treviño Garza",
      "Xóchitl Quezada Olvera",
    ]);
    expect(people("Habló con Itzel Zavala y con Brandon Rangel.")).toEqual([
      "Itzel Zavala",
      "Brandon Rangel",
    ]);
  });

  it("does not take a place or a lone 'Guadalupe' for a person", () => {
    expect(
      people("Viajó de Culiacán a Hermosillo, y de Toluca a Morelia por la Calle Guadalupe."),
    ).toEqual([]);
  });

  it("keeps the public bodies as context", () => {
    const r = new Masker(new Vault()).mask(
      "El Servicio de Administración Tributaria y el Instituto Mexicano del Seguro Social respondieron.",
    );
    expect(r.findings).toEqual([]);
  });
});

describe("a Mexican document", () => {
  const document = `El C. Miguel Ángel Gómez Hernández, con RFC GOHM8503121A8 y CURP GOHM850312HJCMRN05, vive en Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, C.P. 03100, Ciudad de México. Su CLABE es 012180001234567899.`;

  it("masks every identifier, keeps the context and restores it all", () => {
    const vault = new Vault();
    const masked = new Masker(vault).mask(document).text;
    for (const secret of [
      "Miguel",
      "GOHM8503121A8",
      "GOHM850312HJCMRN05",
      "Insurgentes",
      "03100",
      "012180001234567899",
    ]) {
      expect(masked).not.toContain(secret);
    }
    expect(masked).toContain("Ciudad de México");
    expect(masked).toMatch(/\[RFC_1\]/u);
    expect(masked).toMatch(/\[CURP_1\]/u);
    expect(vault.restore(masked).text).toBe(document);
  });

  it("restores a marker the AI writes in another spelling: [RFC 1], curp_1", () => {
    const vault = new Vault();
    new Masker(vault).mask("RFC GOHM8503121A8, CURP GOHM850312HJCMRN05");
    expect(vault.restore("Su [RFC 1] y su curp_1").text).toBe(
      "Su GOHM8503121A8 y su GOHM850312HJCMRN05",
    );
  });

  it("types spreadsheet columns by their header: RFC, CURP, CLABE and IMSS", () => {
    const masker = new Masker(new Vault());
    const out = processCsv(
      "Nombre;RFC;CURP;CLABE;IMSS\nLaura Ramírez;RAPL9208152BA;RAPL920815MDFMRS04;012180001234567899;42817590344\n",
      (text, header) => masker.replacements(text, "empleados.csv", header),
    );
    expect(out).toBe(
      "Nombre;RFC;CURP;CLABE;IMSS\n[PERSONA_1];[RFC_1];[CURP_1];[CUENTA_1];[NSS_1]\n",
    );
  });
});
