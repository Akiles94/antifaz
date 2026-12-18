import { describe, expect, it } from "vitest";
import { Masker } from "../engine/masker.ts";
import { escapeFor, findMarkers, type Mode } from "./markers.ts";
import { Vault } from "./vault.ts";

const TYPES = ["PERSONA", "DNI", "TARJETA_SANITARIA"];
const found = (text: string, mode: Mode) => findMarkers(text, TYPES, mode).map((m) => m.marker);

describe("markers as an AI leaves them", () => {
  it("accepts every spelling in prose", () => {
    const text =
      "[PERSONA_1] PERSONA_2 persona_3 \\[PERSONA_4\\] PERSONA\\_5 [Persona 6] [ PERSONA-7 ] [TARJETA SANITARIA 1] TARJETA_SANITARIA_2 **[DNI_1]**";
    expect(found(text, "prose")).toEqual([
      "[PERSONA_1]",
      "[PERSONA_2]",
      "[PERSONA_3]",
      "[PERSONA_4]",
      "[PERSONA_5]",
      "[PERSONA_6]",
      "[PERSONA_7]",
      "[TARJETA_SANITARIA_1]",
      "[TARJETA_SANITARIA_2]",
      "[DNI_1]",
    ]);
  });

  it("does not take identifiers for markers", () => {
    expect(found("MI_PERSONA_1 persona1 PERSONAS_1 xDNI_1 PERSONA_1x", "prose")).toEqual([]);
  });

  it("is strict in code: only upper case, so persona_1 stays a variable", () => {
    expect(
      found("x = '[PERSONA_1]'; persona_1 = DNI_2; [persona_3]; \\[PERSONA_4\\]", "code"),
    ).toEqual(["[PERSONA_1]", "[DNI_2]"]);
  });

  it("finds markers inside file names, with underscores or dashes and any case", () => {
    expect(found("informe_PERSONA_1.docx", "name")).toEqual(["[PERSONA_1]"]);
    expect(found("Contrato-persona-12-final.docx", "name")).toEqual(["[PERSONA_12]"]);
    expect(found("informe_TARJETA_SANITARIA_3.md", "name")).toEqual(["[TARJETA_SANITARIA_3]"]);
    expect(found("MIPERSONA_1.docx", "name")).toEqual([]);
  });

  it("returns nothing without types", () => {
    expect(findMarkers("[PERSONA_1]", [], "prose")).toEqual([]);
  });
});

describe("real values made safe for where they go", () => {
  it("escapes quotes in code strings, whichever quote is open", () => {
    const v = 'Josep d\'Alós "Pep"';
    expect(escapeFor("code", v, "x = '[PERSONA_1]'", 5)).toBe('Josep d\\\'Alós "Pep"');
    expect(escapeFor("code", v, 'x = "Hola [PERSONA_1]"', 12)).toBe('Josep d\'Alós \\"Pep\\"');
    expect(escapeFor("code", "C:\\dir", "x = '[PERSONA_1]'", 5)).toBe("C:\\\\dir");
  });

  it("leaves values alone outside strings, and a quote closed earlier on the line", () => {
    const v = "d'Alós";
    expect(escapeFor("code", v, "# nota: [PERSONA_1]", 8)).toBe(v);
    expect(escapeFor("code", v, "a = 'x'; b = [PERSONA_1]", 15)).toBe(v);
    expect(escapeFor("code", v, "a = 'x\\'y [PERSONA_1]'", 12)).toBe("d\\'Alós");
  });

  it("doubles quotes in SQL, escapes markup and cleans file names", () => {
    expect(escapeFor("sql", "d'Alós", "WHERE n = '[PERSONA_1]'", 12)).toBe("d''Alós");
    expect(escapeFor("markup", "Pérez & <García>", "<p>[PERSONA_1]</p>", 3)).toBe(
      "Pérez &amp; &lt;García&gt;",
    );
    expect(escapeFor("name", "C/ Mayor 5: 2º?", "x", 0)).toBe("C- Mayor 5- 2º-");
    expect(escapeFor("prose", "d'Alós & Cía", "x", 0)).toBe("d'Alós & Cía");
  });
});

describe("Vault.scan", () => {
  const vault = new Vault();
  new Masker(vault).mask("Escribe a Lucía Gil Ortega (DNI 12345678Z).");

  it("restores known markers and reports the ones the AI made up", () => {
    const { text, count, unknown } = vault.restore("[PERSONA_1] y [PERSONA_9], dni_1 y DNI_5");
    expect(text).toBe("Lucía Gil Ortega y [PERSONA_9], 12345678Z y DNI_5");
    expect(count).toBe(2);
    expect(unknown).toEqual(["[PERSONA_9]", "[DNI_5]"]);
  });

  it("restores names with the same rules, and keeps the rest of the name", () => {
    expect(vault.restoreName("Informe_PERSONA_1_final.docx")).toBe(
      "Informe_Lucía Gil Ortega_final.docx",
    );
    expect(vault.restoreName("sin datos.docx")).toBe("sin datos.docx");
  });

  it("escapes by mode", () => {
    const v = new Vault();
    v.register("PERSONA", "Joan d'Ors");
    expect(v.restore("n = '[PERSONA_1]'", "code").text).toBe("n = 'Joan d\\'Ors'");
    expect(v.restore("n = '[PERSONA_1]'", "sql").text).toBe("n = 'Joan d''Ors'");
  });
});
