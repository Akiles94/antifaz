import { describe, expect, it } from "vitest";
import type { Finding } from "../detect/finding.ts";
import { detectPatterns } from "../detect/patterns.ts";
import { detectPersons } from "../detect/persons.ts";
import { detectAddresses, detectOrganizations } from "../detect/places.ts";
import { Masker } from "../engine/masker.ts";
import { resolveOverlaps } from "../engine/resolve.ts";
import { processCsv } from "../formats/csv.ts";
import { Vault } from "../vault/vault.ts";
import { isValidCbu, isValidCuit } from "./argentina.ts";

/** The values of one type once overlaps are resolved, as the engine does before it masks. */
const found = (fs: Finding[], type: string): string[] =>
  resolveOverlaps(fs)
    .filter((f) => f.type === type)
    .map((f) => f.text);

const patterns = (text: string, type: string): string[] => found(detectPatterns(text), type);

describe("Argentine check digits", () => {
  it("validates a CUIT, CUIL or CDI: prefix and modulo-11 check digit", () => {
    expect(isValidCuit("33-69345023-9")).toBe(true); // the tax agency's own
    expect(isValidCuit("30-70308853-4")).toBe(true);
    expect(isValidCuit("20-12345678-6")).toBe(true);
    expect(isValidCuit("27123456780")).toBe(true);
    expect(isValidCuit("20 12345678 6")).toBe(true);
    expect(isValidCuit("20-12345678-7")).toBe(false); // wrong check digit
    expect(isValidCuit("25-12345678-6")).toBe(false); // no such prefix
    expect(isValidCuit("20-30456789-0")).toBe(false); // a computed 10 is never written
    expect(isValidCuit("20-1234567-6")).toBe(false); // too short
  });

  it("validates a CBU: the check digit of each of its two blocks", () => {
    expect(isValidCbu("2850590940090418135201")).toBe(true);
    expect(isValidCbu("0170099220000067797370")).toBe(true);
    expect(isValidCbu("01400106 71234567890125")).toBe(true);
    expect(isValidCbu("2850590840090418135201")).toBe(false); // first block
    expect(isValidCbu("2850590940090418135202")).toBe(false); // second block
    expect(isValidCbu("285059094009041813520")).toBe(false); // 21 digits
  });
});

describe("Argentine identifiers", () => {
  it("finds a CUIT by itself, with dashes, spaces or none, whoever it belongs to", () => {
    const text = "Facturó 30-70308853-4, 20 12345678 6 y 27123456780 el mes pasado";
    expect(patterns(text, "CUIT")).toEqual(["30-70308853-4", "20 12345678 6", "27123456780"]);
  });

  it("ignores look-alikes: a wrong check digit, an unknown prefix, random digits", () => {
    expect(patterns("Orden 30-12345678-9, 25-12345678-6 y 20-12345678-7.", "CUIT")).toEqual([]);
    expect(patterns("Pedido 98765432101 y 20-1234567-6.", "CUIT")).toEqual([]);
  });

  it("finds a CUIT, CUIL or CDI after its label, even with a typo in the check digit", () => {
    expect(patterns("CUIT: 30-70308853-4 y CUIL 27-12345678-0 y CDI 20123456786", "CUIT")).toEqual([
      "30-70308853-4",
      "27-12345678-0",
      "20123456786",
    ]);
    expect(patterns("CUIT/CUIL N° 20-12345678-6, C.U.I.T. 30-70308853-9", "CUIT")).toEqual([
      "20-12345678-6",
      "30-70308853-9",
    ]);
  });

  it("finds a CBU alone, in two blocks, or after its label; the CVU of a wallet needs its label", () => {
    const text =
      "A 0140010671234567890125, a 01400106 71234567890125 o al CBU 2850590940090418135201 y CVU: 0000003100012345678901";
    expect(patterns(text, "CUENTA")).toEqual([
      "0140010671234567890125",
      "01400106 71234567890125",
      "2850590940090418135201",
      "0000003100012345678901",
    ]);
    expect(patterns("Dato 0000003100012345678901 suelto", "CUENTA")).toEqual([]);
    expect(patterns("Dato 0140010671234567890126 suelto", "CUENTA")).toEqual([]);
  });

  it("finds the alias that takes the place of the CBU, and not a nickname", () => {
    expect(patterns("alias: JUAN.PEREZ.MP", "CUENTA")).toEqual(["JUAN.PEREZ.MP"]);
    expect(patterns("mi alias es juan.perez y el alias CBU hernan.quiroga.mp.", "CUENTA")).toEqual([
      "juan.perez",
      "hernan.quiroga.mp",
    ]);
    expect(patterns("Lo llamaban alias El Chapo, alias Jean-Pierre", "CUENTA")).toEqual([]);
  });

  it("finds a DNI said in a sentence, but not an amount written the same way", () => {
    expect(patterns("Mi DNI es 35.123.456 y mi documento es 30123456", "DNI")).toEqual([
      "35.123.456",
      "30123456",
    ]);
    expect(patterns("Cobró $12.345.678 en total", "DNI")).toEqual([]);
  });

  it("finds case numbers after Expte., CUIJ and IPP", () => {
    expect(patterns("Expte. N° 12345/2023 - Autos sobre daños", "EXPEDIENTE")).toEqual([
      "12345/2023",
    ]);
    expect(patterns("CUIJ: 21-02548754-3, IPP 12-00-012345-23/00.", "EXPEDIENTE")).toEqual([
      "21-02548754-3",
      "12-00-012345-23/00",
    ]);
  });
});

describe("Argentine phones and plates", () => {
  it("finds the numbers of Buenos Aires, with or without the 0 and the 15", () => {
    expect(
      patterns(
        "Llamar al 011 4567-8901, al (011) 15-5123-4567, al 11 5555-1234 o al +54 9 11 5123-4567",
        "TELEFONO",
      ),
    ).toEqual(["011 4567-8901", "(011) 15-5123-4567", "11 5555-1234", "+54 9 11 5123-4567"]);
  });

  it("finds the numbers of the other provinces, with their longer area codes", () => {
    expect(
      patterns("(0351) 456-7890, 0221 423-4567 y celular 0261 15-512-3456", "TELEFONO"),
    ).toEqual(["(0351) 456-7890", "0221 423-4567", "0261 15-512-3456"]);
  });

  it("finds a mobile with no area code and a landline of eight digits next to 'teléfono'", () => {
    expect(patterns("Mi número es 15 5123-4567", "TELEFONO")).toEqual(["15 5123-4567"]);
    expect(patterns("teléfono 4567-8901", "TELEFONO")).toEqual(["4567-8901"]);
    expect(patterns("El código 4567-8901 del trámite", "TELEFONO")).toEqual([]);
  });

  it("leaves toll-free numbers and other digits alone", () => {
    expect(patterns("Línea 0800-333-1234 o 0800 222 3456 y 2019 5555 mil", "TELEFONO")).toEqual([]);
  });

  it("finds plates of the three eras only next to 'patente', 'dominio' or a vehicle", () => {
    expect(
      patterns("patente AB 123 CD, dominio AC456EF, auto con patente ABC 123", "MATRICULA"),
    ).toEqual(["AB 123 CD", "AC456EF", "ABC 123"]);
    expect(patterns("la moto con patente A 123 BCD y la otra 123 ABC", "MATRICULA")).toEqual([
      "A 123 BCD",
      "123 ABC",
    ]);
    expect(patterns("Código AB 123 CD sin contexto", "MATRICULA")).toEqual([]);
  });
});

describe("Argentine addresses", () => {
  const addresses = (text: string): string[] => found(detectAddresses(text), "DIRECCION");

  it("finds the floor and the door, quoted or not", () => {
    expect(
      addresses(
        'Av. Santa Fe 3421, 5° "B", y Av. Corrientes 1234, piso 8° “C”, y Bv. Oroño 1250, 2° A, Rosario',
      ),
    ).toEqual([
      'Av. Santa Fe 3421, 5° "B"',
      "Av. Corrientes 1234, piso 8° “C”",
      "Bv. Oroño 1250, 2° A",
    ]);
    expect(addresses("Av. Rivadavia 8765, 3° Piso, Oficina 12, CABA")).toEqual([
      "Av. Rivadavia 8765, 3° Piso, Oficina 12",
    ]);
  });

  it("finds the streets of La Plata, named by number, with the corners they stand between", () => {
    expect(addresses("calle 7 N° 1234 entre 50 y 51, La Plata")).toEqual([
      "calle 7 N° 1234 entre 50 y 51",
    ]);
    expect(addresses("Av. Rivadavia 4567 esq. Jujuy, Flores")).toEqual([
      "Av. Rivadavia 4567 esq. Jujuy",
    ]);
  });

  it("finds a street with no 'calle' after the words that say where somebody lives", () => {
    expect(
      addresses("con domicilio en Bartolomé Mitre 434, Ciudad Autónoma de Buenos Aires"),
    ).toEqual(["Bartolomé Mitre 434"]);
    expect(addresses("Su domicilio legal: San Martín 55, Mendoza")).toEqual(["San Martín 55"]);
    expect(addresses("domicilio en Dr. Luis Agote 2000, B° Alberdi, Córdoba")).toEqual([
      "Dr. Luis Agote 2000, B° Alberdi",
    ]);
  });

  it("does not take a town and a number for a street: years, postal codes of other countries", () => {
    expect(addresses("Reside en Mendoza 25 años y vive en Rosario 10 meses")).toEqual([]);
    expect(addresses("domiciliado en Madrid 28001")).toEqual([]);
    expect(addresses("Estuvo en Córdoba 2 veces")).toEqual([]);
  });

  it("does not take 'Av. 9 de Julio', with no house number, for an address", () => {
    expect(
      addresses("Av. 9 de Julio y Corrientes quedan cerca, y la Av. Corrientes también"),
    ).toEqual([]);
  });

  it("finds a postal code after its label: four digits, or letter, four digits and three letters", () => {
    expect(addresses("C.P. 1425, CP X5000, código postal C1425BGW")).toEqual([
      "1425",
      "X5000",
      "C1425BGW",
    ]);
  });

  it("finds a street named after a title, an initial or a date", () => {
    expect(
      addresses("Av. Leandro N. Alem 1050, Piso 3 Dto. B y Calle Dr. Luis Agote 2000"),
    ).toEqual(["Av. Leandro N. Alem 1050, Piso 3 Dto. B", "Calle Dr. Luis Agote 2000"]);
  });
});

describe("Argentine companies and people", () => {
  const orgs = (text: string): string[] => found(detectOrganizations(text), "ORGANIZACION");
  const people = (text: string): string[] => found(detectPersons(text), "PERSONA");

  it("finds the legal forms of Argentina, whole", () => {
    expect(
      orgs(
        "Pérez Hnos. S.R.L., Industrias del Sur SRL, Metalúrgica Cuyo S.A.I.C., Textil Norte S.A.C.I.F. y Ferretería El Tornillo S.R.L.",
      ),
    ).toEqual([
      "Pérez Hnos. S.R.L.",
      "Industrias del Sur SRL",
      "Metalúrgica Cuyo S.A.I.C.",
      "Textil Norte S.A.C.I.F.",
      "Ferretería El Tornillo S.R.L.",
    ]);
  });

  it("does not read the initial of a person after 'S.A.' as part of the legal form", () => {
    expect(orgs("Acme S.A. J. Pérez firmó")).toEqual(["Acme S.A."]);
  });

  it("gives 'Ferretería El Tornillo' and its S.R.L. name the same marker", () => {
    const r = new Masker(new Vault()).mask(
      "Ferretería El Tornillo S.R.L. firmó. Ferretería El Tornillo pagó.",
    );
    expect(r.text).toBe("[ORGANIZACION_1] firmó. [ORGANIZACION_1] pagó.");
  });

  it("keeps a Spanish S.L. and S.A. as they were", () => {
    expect(
      orgs("Contrató con Reformas Bizkaia Integral, S.A. y Pérez e Hijos, S.L. el servicio"),
    ).toEqual(["Reformas Bizkaia Integral, S.A.", "Pérez e Hijos, S.L."]);
  });

  it("finds names after the titles and labels of Argentine documents", () => {
    expect(people("La Esc. Marcela Inés Moretti certificó la firma")).toEqual([
      "Marcela Inés Moretti",
    ]);
    expect(people("Locador: Néstor Fabián Villegas")).toEqual(["Néstor Fabián Villegas"]);
    expect(people("el locador Rubén Cabrera y la locataria Silvana Peralta")).toEqual([
      "Rubén Cabrera",
      "Silvana Peralta",
    ]);
  });

  it("knows Argentine names, Italian surnames among them", () => {
    expect(people("Hablé con Lautaro Ricci y con Vanina Giuliani.")).toEqual([
      "Lautaro Ricci",
      "Vanina Giuliani",
    ]);
  });

  it("does not take a province or a city for a person, but 'Rosario Fernández' is one", () => {
    expect(
      people("Viajó de Rosario a Salta, y de Mendoza a Godoy Cruz por Luján de Cuyo."),
    ).toEqual([]);
    expect(people("Ayer hablé con Rosario Fernández")).toEqual(["Rosario Fernández"]);
  });

  it("does not take a list of towns for a couple of people, though 'Rosario' and 'Mar' are given names", () => {
    expect(people("Hay vuelos a Mar del Plata y Rosario, y de Salta a Mendoza.")).toEqual([]);
    expect(people("Viaja a Mar del Plata, Rosario y Salta.")).toEqual([]);
    expect(people("Hablé con Rosario Fernández y con Marta Gómez.")).toEqual([
      "Rosario Fernández",
      "Marta Gómez",
    ]);
  });

  it("does not take a municipality for a person", () => {
    expect(people("Municipalidad de Rosario y Municipalidad de Godoy Cruz informaron")).toEqual([]);
  });

  it("keeps the public bodies as context", () => {
    const r = new Masker(new Vault()).mask(
      "La Administración Nacional de la Seguridad Social y el Banco de la Nación Argentina respondieron.",
    );
    expect(r.findings).toEqual([]);
  });
});

describe("an Argentine document", () => {
  const document = `Hernán Gabriel Quiroga, DNI 28.456.123, CUIT 20-28456123-7, vive en Av. Santa Fe 3421, 5° "B", C.P. C1425BGW, Ciudad Autónoma de Buenos Aires. Su CBU es 0140010671234567890125, alias hernan.quiroga.mp, y su celular el 11 5555-1234.`;

  it("masks every identifier, keeps the context and restores it all", () => {
    const vault = new Vault();
    const masked = new Masker(vault).mask(document).text;
    for (const secret of [
      "Hernán",
      "Quiroga",
      "28.456.123",
      "20-28456123-7",
      "Santa Fe 3421",
      "C1425BGW",
      "0140010671234567890125",
      "5555-1234",
    ]) {
      expect(masked).not.toContain(secret);
    }
    expect(masked).toContain("Ciudad Autónoma de Buenos Aires");
    expect(masked).toMatch(/CUIT \[CUIT_1\]/u);
    expect(vault.restore(masked).text).toBe(document);
  });

  it("restores a marker the AI writes in another spelling: [CUIT 1], cuit_1", () => {
    const vault = new Vault();
    new Masker(vault).mask("CUIT 20-12345678-6, CBU 0140010671234567890125");
    expect(vault.restore("Su [CUIT 1] y su cuit_1").text).toBe(
      "Su 20-12345678-6 y su 20-12345678-6",
    );
  });

  it("types spreadsheet columns by their header: CUIT, CUIL, CBU, alias and patente", () => {
    const masker = new Masker(new Vault());
    const out = processCsv(
      "Nombre;CUIT;CUIL;CBU;Alias;Patente\nLaura Ramírez;30-70308853-4;27-12345678-0;0140010671234567890125;laura.ramirez.mp;AB123CD\n",
      (text, header) => masker.replacements(text, "clientes.csv", header),
    );
    expect(out).toBe(
      "Nombre;CUIT;CUIL;CBU;Alias;Patente\n[PERSONA_1];[CUIT_1];[CUIT_2];[CUENTA_1];[CUENTA_2];[MATRICULA_1]\n",
    );
  });
});
