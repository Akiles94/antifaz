# Changelog

## Unreleased

**Mexico.** The third country pack, `src/countries/mexico.ts`.

- New markers `CURP` and `RFC`. A CURP is found by itself when its shape, birth date and check digit
  fit (and after the label "CURP" even with a typo); an RFC (12 characters for a company, 13 for a
  person, separators and lower case allowed) is found by itself when its date exists and its check
  digit fits, and after the label "RFC", "R.F.C." or "registro federal de contribuyentes" in any
  shape, even cut short. The generic `XAXX010101000` and `XEXX010101000` are not masked.
- CLABE (18 digits, alone or in groups, check digit and a real bank code) and the label "CLABE" are
  `CUENTA`. IMSS numbers (11 digits, Luhn) are `NSS` after their label. The INE voter key
  (`clave de elector`) and the `cédula profesional` are `CEDULA`.
- Case numbers: `juicio de amparo (directo|indirecto)`, `amparo directo`, `toca`, `causa penal`,
  `averiguación previa` and `juicio oral|ejecutivo|ordinario …` followed by `123/2024` (also
  `456/2023-II`), and `carpeta de investigación`, `NUC`, `NIC` with the alphanumeric files of the
  prosecutors (`FGJCDMX/CUH-3/UI-2 C/D/01234/05-2024`).
- Phones: `55 1234 5678`, `(33) 3123-4567`, `81-1234-5678`, `55 12 34 56 78`, `(442) 123 4567`,
  `722-123-4567` (`+52` was already read). Plates (`ABC-123-D`, `ABC-12-34`, `A12-BCD`, `123-ABC`)
  next to "placas" or a vehicle.
- Addresses: Mexican streets, avenues, boulevards, calzadas, privadas and ejes with their number
  (`#`, `No.`, `s/n`, `12-B`), `Int.`/`Ext.`/`Depto.`/`Lote`/`Mz.` units, "entre X y Y", colonia,
  alcaldía or municipio and `C.P.`, all in one (`Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle,
  Alcaldía Benito Juárez, C.P. 03100`); `Mz. 5 Lt. 12, Col. Santa María`. A postal code after its
  label may now be any five digits (Mexico's go up to 99998).
- Companies: S.A. de C.V., S. de R.L. (de C.V.), S.A.P.I. (de C.V.), S.A.B. (de C.V.), S.N.C.,
  S. en C., I.A.P., A.C. and "Sociedad Anónima de Capital Variable", with or without dots and in
  capitals. "500 A.C." and "siglo V A.C." (before Christ) are not companies. "Abarrotes",
  "Papelería", "Refaccionaria"… start a company name.
- People: `ciudadano`, `quejoso`, `agraviado`, `imputado`, `Dip.`, `Sen.`, `Gral.`; labels such as
  "Quejoso:", "Tercero interesado:", "Albacea:", "Obligado solidario:"; hand-made given names,
  surnames and places of Mexico. A lone "Guadalupe" (also a street and a colonia) is not a person.
- Public bodies (SAT, IMSS, ISSSTE, Infonavit, CONDUSEF, SCJN, FGR, INE…) are kept as context.
- Fixed (Spain too), found while testing the Mexican rules:
  - `a.C.` and `d.C.` (before and after Christ) were read as the street "C." ("500 A.C. y 5 años"
    became an address), and a conjunction was read as the letter of a house number ("C. Mayor 5 y la
    C/ de la Paz" swallowed the "y").
  - A number that ended a sentence was taken for the first word of the company that follows
    ("Pedido número 20231. Hnos. García, S.L." was one company; so was a phone number before
    "Embotelladora del Norte, S.A. de C.V.", which left its area code visible).
  - Two companies joined by "y" were one ("Casa Hogar A.C. y Servicios Integrales S.L."), and a name
    such as "Hermanos Ruiz y Compañía, S.L." was cut at "Compañía", leaving "Hermanos Ruiz" visible.
  - Two people joined by "y", "e" or "i" were one ("Juan Pérez y María López"); they are now two,
    while "Ortega y Gasset" stays whole.
  - The word inside a marker counted as context: after `[MATRICULA_1]`, any plate-like text nearby
    was masked, so masking an already masked text changed it.
- Library: `ENTITY_TYPES` has `CURP` and `RFC`; `luhn` is exported from `validators.ts`.
  Spreadsheet headers `CURP`, `RFC`, `CLABE`, `IMSS`, `Clave de elector` and `INE` type their column.
- Evaluation: four Mexican documents (a lease, an amparo, a payroll certificate and a chat) and one
  clean text. Measured with the engine as it was before the Mexican rules they scored 58.3 %
  coverage (35/60) and 96.4 % context (27/28).

**Ecuador and Colombia.** The first Latin American countries, written as rule packs: each country is
one file in `src/countries/` (rules, names, places), so the next ones are a file each.

- New markers `CEDULA`, `RUC` and `NIT`. Ecuadorian cédulas (province, type digit and modulo 10) and
  RUCs (person, private company and public body) are found by themselves; the NIT is found by
  itself when its DIAN check digit fits. Colombian cédulas, `T.I.`, `C.E.` and short NITs have no
  check digit and are found after their label ("C.C. 1.012.345.678", "cédula, la 79456123").
- Case numbers: Ecuador's `17230-2023-01234`, Colombia's 23-digit radicado (with or without
  separators), and `radicado`, `NUNC`, `proceso No.` after their label. Colombian property
  registration numbers (`matrícula inmobiliaria 50C-1234567`) are `REF_CATASTRAL`.
- Bank accounts after their label ("cuenta de ahorros del Banco X No. …"), plates next to the word
  "placa" (`PBA-4821`, `ABC123`, `ABC12D`), and passports of the form letter + digits.
- Phones: Ecuadorian mobiles and landlines, Colombian mobiles (300–359) and landlines (601–608).
  A landline without separators is only taken next to a word such as "teléfono".
- Addresses: Quito's grid with its cross street (`Av. Amazonas N24-123 y Colón`), Guayaquil's
  blocks and plots (`Cdla. Kennedy Norte, Mz. 105 Solar 4`), a numbered address with its cross
  street (`Av. 9 de Octubre 1234 y Pichincha`), Colombian grid addresses (`Cra. 15 A Bis # 120-22
  Sur`, `Calle 72 # 10-34 Torre B Oficina 1201`, `Carrera 7 con Calle 72`) and six-digit postal
  codes after their label. A street named by a number with no house number ("la calle 72", "la
  Carrera 7 Sur") is no longer an address.
- Companies: S.A.S. (also `S.A.S. BIC`), Ltda., Cía. Ltda., C.A., S.C.A., E.S.P. and E.P.; the
  Spanish legal forms are unchanged. "Centro Comercial El Poblado" is a place, not a company.
- People: `Abg.`, `Econ.`, `Mgs.`; `accionante`, `convocado`, `apoderado`…; "Apellidos y nombres:";
  hand-made given names, surnames and places of both countries.
- Public bodies of both countries (SRI, IESS, DIAN, Registraduría, Rama Judicial…) are kept as
  context.
- Fixed (Spain too): a salutation to a court ("SEÑOR JUEZ", "Señora Magistrada:") was masked as a
  person because "Juez" is also a surname. It is only refused when it opens a name: "Carlos Juez"
  is still masked.
- Library: `ENTITY_TYPES` has the three new types. Evaluation: a set of five Ecuadorian and
  Colombian documents and two clean texts (`npm run eval`). Measured with the Spanish engine alone
  they scored 73.1 % coverage (49/67) and 90.0 % context (27/30).

## 0.3.0 — 2026-12-18

- **Breaking:** the default output folders are now in English: `masked` (was `enmascarados`) for
  `mask` and `restored` (was `restaurados`) for `unmask`. Restored single files end in
  `.restored` (was `.restaurado`): `chat.md` → `restored/chat.restored.md`. `-o` still sets any
  folder you want.
- Restoring a folder with the wrong vault no longer goes unnoticed. Every vault has a random id
  (older vaults get one the next time they are saved), `ANTIFAZ.md` carries it in a comment, and
  `unmask` on a folder stops if the guide says another vault masked it. `--force` restores anyway.
  `mask` prints the id. Single files and pasted text carry no id and are not checked.
- Docs: new "How restoring works" section (README and README.es): antifaz reads the markers and
  looks them up in the vault, so the same vault has to be used to restore.

## 0.2.0 — 2026-12-18

Work with an AI on a folder, and restore everything it makes.

- `antifaz mask <folder> -o <copy>` keeps the folder structure, masks file and folder names
  (`Contrato Ioana Popescu.docx` → `Contrato PERSONA_1.docx`) and writes `ANTIFAZ.md`, instructions
  for the AI without real data (`--guide <name>`, `--no-guide`). Files antifaz cannot mask are not
  copied and are listed. **Breaking:** masked files from a folder no longer get the `.antifaz`
  suffix; single files still do.
- `antifaz unmask <folder> -o <final>` restores whole folders with the same structure, restores
  file and folder names, copies what is not text as it is, and never copies the guide.
- It reports markers that are not in the vault (the AI made them up) and `[FALTA: …]` gaps.
- Markers an AI deforms are recovered: `persona_1`, `\[PERSONA_1\]`, `PERSONA\_1`, `[PERSONA 1]`,
  `[TARJETA SANITARIA 1]`; in file names, `informe_persona-1.docx`. In code only the exact capital
  form is restored, so variables named `persona_1` are left alone.
- Real values are escaped for where they land: quotes in Python, JS and other code strings,
  doubled quotes in SQL, `& < >` in HTML, XML and SVG, and JSON is encoded again.
- New formats: code (`.py .js .ts .java .go .rs .rb .php .cs .c .cpp .swift .sh .ps1 .r…`), `.sql`,
  `.svg`, `.ipynb`, `.jsonl`, `.toml`, `.ini`, `.css`… JSON is masked per decoded string, keys
  included, so `"\nIoana"` is no longer missed.
- Fixed: with several files, a one-word name ("Marta") could be linked to the full name of
  another document ("Marta Gil Ruiz"), depending on the order in which files were processed.
  A one-word name now only links to a person of its own document, in any order.
- Fixed: a first learning pass over several files registered every entity in every document.
- Fixed: names with Catalan elisions or particles (`Josep d'Alós Puig`, `Maria de l'Horta`,
  `Anna Costa dels Pins`, `Pedro Alves da Silva`) were cut at the apostrophe and masked in pieces.
- The web page restores files with the same rules and shows the markers the AI made up.
- The library exports the folder workflow: `collectJobs`, `maskJobs`, `restoreFolder`…

## 0.1.0 — 2026-12-16

First release.

- Masks Spanish personal data with typed markers (`[PERSONA_1]`, `[DNI_1]`, `[IBAN_1]`…),
  consistent across documents through an encrypted vault (scrypt + AES-256-GCM).
- Detects people (titles, form labels, greetings, signatures, chats, self-introductions, INE given
  names and surnames), organisations, Spanish addresses, DNI, NIE, CIF, NSS, IBAN, CCC, cards,
  phones, emails, URLs, IPs, health card codes, court and medical record numbers, number plates,
  cadastral references and dates of birth.
- Formats: .txt .md .json .xml .html .eml .csv .tsv .docx .pptx .xlsx, and text PDFs through
  poppler's `pdftotext`. Office files keep their formatting; author metadata is removed.
- `unmask` restores the AI's answer; equivalence table in Excel, CSV, HTML, Markdown or JSON;
  `exclude` for false positives; `add` and `antifaz.json` for your own terms.
- Masking several files learns from all of them first, so a name recognised only in the last file
  is also masked in the first.
- Local web page (`antifaz ui`) in Spanish, on 127.0.0.1 behind a random token.
- Evaluation: development, holdout, blind and clean sets, with the first-run results in the README.
