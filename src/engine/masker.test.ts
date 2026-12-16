import { describe, expect, it } from "vitest";
import { Vault } from "../vault/vault.ts";
import { flexiblePattern, Masker } from "./masker.ts";
import { resolveOverlaps } from "./resolve.ts";

const masker = (options = {}) => new Masker(new Vault(), options);

describe("flexiblePattern", () => {
  it("ignores case, accents and spacing in names", () => {
    const re = new RegExp(flexiblePattern("José  Núñez", false), "iu");
    expect(re.test("JOSE NUNEZ")).toBe(true);
    expect(re.test("josé\nnúñez")).toBe(true);
  });

  it("ignores separators in codes", () => {
    const re = new RegExp(flexiblePattern("612345678", true), "u");
    expect(re.test("612 34 56 78")).toBe(true);
    expect(re.test("612-345-678")).toBe(true);
  });
});

describe("resolveOverlaps", () => {
  const f = (start: number, end: number, type: string, score: number) => ({
    start,
    end,
    type,
    score,
    text: "x".repeat(end - start),
    source: "t",
  });

  it("keeps the best finding and drops what it covers", () => {
    expect(resolveOverlaps([f(0, 10, "PERSONA", 0.8), f(2, 6, "DNI", 0.5)])).toHaveLength(1);
  });

  it("lets a longer finding of the same type grow over a shorter one", () => {
    const [kept] = resolveOverlaps([f(0, 5, "PERSONA", 0.95), f(0, 12, "PERSONA", 0.8)]);
    expect(kept?.end).toBe(12);
  });
});

describe("Masker", () => {
  it("masks a text with typed markers and keeps its context", () => {
    const { text } = masker().mask(
      "D.ª María López Torres, con DNI 12345678Z, vive en C/ Mayor 5, 3º A, 28013 Madrid.",
    );
    expect(text).toBe("D.ª [PERSONA_1], con DNI [DNI_1], vive en [DIRECCION_1] Madrid.");
  });

  it("uses the same marker for the same person in every document and every form", () => {
    const m = masker();
    const a = m.mask("La paciente María López Torres ingresó el lunes.", "a.txt").text;
    const b = m.mask("Informe de MARÍA LÓPEZ. La Sra. López Torres evoluciona bien.", "b.txt").text;
    expect(a).toContain("[PERSONA_1]");
    expect(b).not.toMatch(/L[oó]pez|MAR[IÍ]A/iu);
    expect(b.match(/\[PERSONA_\d+\]/gu)).toEqual(["[PERSONA_1]", "[PERSONA_1]"]);
  });

  it("links a single name only within the document where the full name appears", () => {
    const m = masker();
    expect(m.mask("Hola Marta, te escribe Marta Gil Ruiz.", "a").text).toBe(
      "Hola [PERSONA_1], te escribe [PERSONA_1].",
    );
    expect(m.mask("Hola Marta, ¿qué tal?", "b").text).toBe("Hola [PERSONA_2], ¿qué tal?");
    expect(m.mask("Gracias, Marta.", "c").text).toBe("Gracias, [PERSONA_2].");
  });

  it("finds a phone the vault knows in another format", () => {
    const m = masker();
    m.mask("Teléfono: 612 345 678", "a");
    expect(m.mask("Llama al 612-34-56-78 mañana", "b").text).toBe("Llama al [TELEFONO_1] mañana");
  });

  it("keeps public bodies and honours never, always and type filters", () => {
    const m = masker({
      never: ["Ana"],
      always: { ORGANIZACION: ["Proyecto Atlas"] },
      types: ["PERSONA", "ORGANIZACION"],
    });
    const { text } = m.mask(
      "El Juzgado de lo Social y la AEAT revisan el Proyecto Atlas. Hola Ana. Email: a@b.es",
    );
    expect(text).toBe(
      "El Juzgado de lo Social y la AEAT revisan el [ORGANIZACION_1]. Hola Ana. Email: a@b.es",
    );
  });

  it("types a whole table cell from its column header", () => {
    const m = masker();
    const [rep] = m.replacements("Torres", "hoja", "Apellidos");
    expect(rep).toEqual([0, 6, "[PERSONA_1]"]);
    expect(m.replacements("No", "hoja", "Nombre")).toEqual([]);
  });

  it("returns nothing for empty text", () => {
    expect(masker().mask("   ").findings).toEqual([]);
  });
});
