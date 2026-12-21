import { describe, expect, it } from "vitest";
import { Masker } from "../engine/masker.ts";
import { resolveOverlaps } from "../engine/resolve.ts";
import { Vault } from "../vault/vault.ts";
import type { Finding } from "./finding.ts";
import { detectPatterns } from "./patterns.ts";
import { detectPersons } from "./persons.ts";
import { detectAddresses, detectOrganizations } from "./places.ts";
import {
  isValidCard,
  isValidCcc,
  isValidCif,
  isValidDni,
  isValidIban,
  isValidNie,
  isValidNss,
} from "./validators.ts";

const found = (fs: Finding[], type: string): string[] =>
  fs.filter((f) => f.type === type).map((f) => f.text);

describe("check digits", () => {
  it("accepts valid Spanish identifiers and rejects a wrong digit", () => {
    expect(isValidDni("12345678Z")).toBe(true);
    expect(isValidDni("12345678A")).toBe(false);
    expect(isValidNie("X1234567L")).toBe(true);
    expect(isValidNie("X1234567M")).toBe(false);
    expect(isValidCif("B12345674")).toBe(true);
    expect(isValidCif("B12345675")).toBe(false);
    expect(isValidCif("Q2826000H")).toBe(true);
    expect(isValidNss("41/10234567/23")).toBe(true);
    expect(isValidNss("41/10234567/24")).toBe(false);
    expect(isValidCcc("2100 0418 45 0200051332")).toBe(true);
    expect(isValidCcc("2100 0418 46 0200051332")).toBe(false);
    expect(isValidIban("ES91 2100 0418 4502 0005 1332")).toBe(true);
    expect(isValidIban("ES91 2100 0418 4502 0005 1333")).toBe(false);
    expect(isValidCard("4111 1111 1111 1111")).toBe(true);
    expect(isValidCard("4111 1111 1111 1112")).toBe(false);
  });
});

describe("patterns", () => {
  it("finds identifiers by shape and check digit, without labels", () => {
    const fs = detectPatterns(
      "Datos: 12345678Z, X1234567L, B12345674, ES91 2100 0418 4502 0005 1332.",
    );
    expect(found(fs, "DNI")).toEqual(["12345678Z"]);
    expect(found(fs, "NIE")).toEqual(["X1234567L"]);
    expect(found(fs, "CIF")).toEqual(["B12345674"]);
    expect(new Set(found(fs, "IBAN"))).toEqual(new Set(["ES91 2100 0418 4502 0005 1332"]));
  });

  it("finds a mistyped DNI when its label says what it is", () => {
    expect(found(detectPatterns("con DNI 12345678A"), "DNI")).toEqual(["12345678A"]);
  });

  it("finds Spanish phones in their usual groupings", () => {
    const fs = detectPatterns(
      "Llama al 654 321 987, al 91 456 78 90, al +34 612 34 56 78 o al 612345678.",
    );
    expect(found(fs, "TELEFONO")).toEqual(
      expect.arrayContaining(["654 321 987", "91 456 78 90", "+34 612 34 56 78", "612345678"]),
    );
  });

  it("does not take amounts or dates for phones", () => {
    const fs = detectPatterns("Importe: 1.150 euros. Fecha: 12/03/2025. Artículo 54.2.");
    expect(found(fs, "TELEFONO")).toEqual([]);
  });

  it("finds court and file numbers after their label, and nothing more", () => {
    const fs = detectPatterns(
      "Procedimiento Ordinario 123/2024. NHC: 2024-778812. contrató con la demandada la obra.",
    );
    expect(found(fs, "EXPEDIENTE")).toEqual(["123/2024", "2024-778812"]);
  });

  it("finds a date of birth but keeps other dates", () => {
    const fs = detectPatterns("Fecha de nacimiento: 03/11/1968. Ingreso el 04/09/2024.");
    expect(found(fs, "FECHA_NACIMIENTO")).toEqual(["03/11/1968"]);
  });
});

describe("addresses and organisations", () => {
  it("finds Spanish addresses with floor, door and postal code", () => {
    const texts = (t: string) => detectAddresses(t).map((f) => f.text);
    expect(texts("en C/ Alcalá 123, 4º B, 28009 Madrid")).toContain("C/ Alcalá 123, 4º B, 28009");
    expect(texts("en Gran Vía 45, 6º dcha., 48011 Bilbao")).toContain(
      "Gran Vía 45, 6º dcha., 48011",
    );
    expect(texts("Rúa do Hórreo 27, 2º esq., 15702 Santiago")).toContain(
      "Rúa do Hórreo 27, 2º esq., 15702",
    );
    expect(texts("Remitir a 46988 Paterna (Valencia)")).toEqual(["46988"]);
    expect(texts("Unas 12000 Unidades vendidas")).toEqual([]);
    expect(detectAddresses("la calle estaba vacía")).toEqual([]);
  });

  it("finds companies by their legal form and keeps the sentence around them", () => {
    expect(
      detectOrganizations("contra Reformas Bizkaia Integral, S.L., con CIF").map((f) => f.text),
    ).toContain("Reformas Bizkaia Integral, S.L.");
    const caps = detectOrganizations(
      "INTERVIENEN EN NOMBRE DE LA MERCANTIL CONSTRUCCIONES CANO HERMANOS, S.L., CON CIF",
    );
    expect(caps.map((f) => f.text)).toContain("CONSTRUCCIONES CANO HERMANOS, S.L.");
  });
});

describe("persons", () => {
  it("finds names after titles, labels, greetings, signatures and in chats", () => {
    const text = `D. Javier Martínez Ruiz
Arrendataria: Ioana Popescu
Hola Marta,
Atentamente,
Txomin Etxeberria
[12/03/25, 10:32:15] Lupita: vale`;
    const names = detectPersons(text).map((f) => f.text);
    expect(names).toEqual(
      expect.arrayContaining([
        "Javier Martínez Ruiz",
        "Ioana Popescu",
        "Marta",
        "Txomin Etxeberria",
        "Lupita",
      ]),
    );
  });

  it("finds names that start with a given name or hold two surnames, in any case", () => {
    const names = detectPersons("Habló con JOSÉ LUIS ZAMBRANO CEDEÑO y con García López.").map(
      (f) => f.text,
    );
    expect(names).toEqual(expect.arrayContaining(["JOSÉ LUIS ZAMBRANO CEDEÑO", "García López"]));
  });

  it("finds names in payslips, phone calls and Catalan, Galician or Basque forms", () => {
    const names = detectPersons(
      "Trabajador: SANCHIS MOLLÀ, VICENT\nCLIENTE: Hola, soy Abdelkader Benali\nHola Uxía, gracias",
    ).map((f) => f.text);
    expect(names).toEqual(
      expect.arrayContaining(["SANCHIS MOLLÀ, VICENT", "Abdelkader Benali", "Uxía"]),
    );
    expect(names).not.toContain("Hola");
  });

  it("keeps Catalan elisions and particles inside the name", () => {
    const names = detectPersons(
      "Cliente: Josep d'Alós Puig, DNI 1\nSra. Núria D'Urgell Pons\nContacto: Pedro Alves da Silva\nFirmado: JOSEP D'ALÓS PUIG",
    ).map((f) => f.text);
    expect(names).toEqual(
      expect.arrayContaining([
        "Josep d'Alós Puig",
        "Núria D'Urgell Pons",
        "Pedro Alves da Silva",
        "JOSEP D'ALÓS PUIG",
      ]),
    );
  });

  it("does not take places, monuments or common words for people", () => {
    const names = detectPersons(
      "Ruta: Santiago de Compostela, Monte Naranco y Palacio de la Magdalena. Plaza Mayor. Julio de 2024.",
    ).map((f) => f.text);
    expect(names).toEqual([]);
  });

  it("does not take saints, institutions or ALL CAPS headings for people", () => {
    const names = detectPersons(
      "Iglesia de Santa María del Mar. ANTE MÍ, NOTARIO DEL ILUSTRE COLEGIO DE VALENCIA. Rosa el color.",
    ).map((f) => f.text);
    expect(names).toEqual([]);
  });
});

describe("things that look like a street, a company or a couple of names but are not", () => {
  const resolved = (fs: Finding[], type: string): string[] =>
    resolveOverlaps(fs)
      .filter((f) => f.type === type)
      .map((f) => f.text);

  it("does not take 'a.C.' or 'd.C.' (before and after Christ) for the street 'C.'", () => {
    const text = "En el siglo V a.C. vivió; hacia el 500 A.C. y 5 años; en 44 d.C. 5 años después.";
    expect(resolved(detectAddresses(text), "DIRECCION")).toEqual([]);
  });

  it("does not take the conjunction after a house number for its letter", () => {
    expect(
      resolved(detectAddresses("La C. Mayor 5 y la C/ de la Paz 7, 28001 Madrid."), "DIRECCION"),
    ).toEqual(["C. Mayor 5", "C/ de la Paz 7, 28001"]);
    expect(resolved(detectAddresses("Calle Mayor 5 B y Calle Sol 3"), "DIRECCION")).toEqual([
      "Calle Mayor 5 B",
      "Calle Sol 3",
    ]);
  });

  it("reads two companies joined by 'y' as two", () => {
    expect(
      resolved(
        detectOrganizations("Contrató con Acme Hermanos S.L. y Construcciones Cano S.A. ayer."),
        "ORGANIZACION",
      ),
    ).toEqual(["Acme Hermanos S.L.", "Construcciones Cano S.A."]);
  });

  it("keeps 'y Compañía' as part of a name instead of cutting it at the keyword", () => {
    expect(
      resolved(detectOrganizations("Hermanos Ruiz y Compañía, S.L. cobró."), "ORGANIZACION"),
    ).toEqual(["Hermanos Ruiz y Compañía, S.L."]);
  });

  it("does not take a number that ends a sentence for the start of the next company", () => {
    expect(
      resolved(
        detectOrganizations("Pedido número 20231. Hnos. García, S.L. envía hoy."),
        "ORGANIZACION",
      ),
    ).toEqual(["Hnos. García, S.L."]);
  });

  it("reads two people joined by 'y', 'e' or 'i' as two, and keeps a compound surname whole", () => {
    const people = (text: string): string[] => resolved(detectPersons(text), "PERSONA");
    expect(people("Firman Juan Pérez y María López en nombre propio.")).toEqual([
      "Juan Pérez",
      "María López",
    ]);
    expect(people("Habló Pedro Gómez e Isabel Navarro con Luis García i Pere Vila.")).toEqual([
      "Pedro Gómez",
      "Isabel Navarro",
      "Luis García",
      "Pere Vila",
    ]);
    expect(people("D. Juan Pérez y Dña. María López Ruiz")).toEqual([
      "Juan Pérez",
      "María López Ruiz",
    ]);
    expect(people("Escribió José Ortega y Gasset.")).toEqual(["José Ortega y Gasset"]);
    // The text between the two names is kept as it was.
    const r = new Masker(new Vault()).mask("Firman Juan Pérez y María López hoy.");
    expect(r.text).toBe("Firman [PERSONA_1] y [PERSONA_2] hoy.");
  });
});
