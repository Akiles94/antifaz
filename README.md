# antifaz

[![npm](https://img.shields.io/npm/v/antifaz)](https://www.npmjs.com/package/antifaz)
[![CI](https://github.com/Akiles94/antifaz/actions/workflows/ci.yml/badge.svg)](https://github.com/Akiles94/antifaz/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Put a mask on your documents before you give them to an AI.**

antifaz replaces the personal data in documents written in Spanish (Spain, Ecuador, Colombia, Mexico and Argentina) with typed markers (`[PERSONA_1]`,
`[DNI_1]`, `[IBAN_1]`…) that keep the meaning, keeps every marker consistent across all your
documents, gives you the equivalence table, and puts the real values back into the AI's answer.
Everything runs on your machine: no model, no network calls, no telemetry, no runtime dependencies.

[Leer en español](README.es.md)

```text
Dña. María José Cano Vidal (DNI 33456789T), vecina de C/ Colón 18, 3º B, 46004 Valencia, reclama
a Reformas Bizkaia Integral, S.L. 4.850 € por una obra sin terminar. El encargado, Sr. Etxeberria,
admitió el retraso por correo (txomin@reformasbizkaia.es). Cano Vidal pagó por transferencia desde
ES91 2100 0418 4502 0005 1332.
```

becomes

```text
Dña. [PERSONA_1] (DNI [DNI_1]), vecina de [DIRECCION_1] Valencia, reclama a [ORGANIZACION_1]
4.850 € por una obra sin terminar. El encargado, Sr. [PERSONA_2], admitió el retraso por correo
([EMAIL_1]). [PERSONA_1] pagó por transferencia desde [IBAN_1].
```

The AI still knows who claims what from whom, how much, and why: the amount, the city and the
story stay. "Cano Vidal" later in the text is the same `[PERSONA_1]`, and so it will be in the next
document you mask. When the AI answers *"send a burofax to [ORGANIZACION_1] on behalf of
[PERSONA_1]…"*, `antifaz unmask` gives you the answer with the real names.

## Quick start

Requires Node 24. Works on Windows, macOS and Linux.

```bash
npx antifaz mask ./expediente -t tabla.xlsx   # masks every file into ./masked, plus the table
npx antifaz unmask respuesta.txt              # puts the real values back into the AI's answer
npx antifaz ui                                # the same in a local web page (Spanish), for non-developers
```

The first run creates `antifaz.vault`, encrypted with a passphrase you choose. Use the same vault
for every document of a case and the markers stay the same in all of them.

| | Command |
|---|---|
| Mask files, or whole folders keeping their structure | `antifaz mask <files or folders…>` |
| Mask what you paste | `antifaz text < nota.txt` or `pbpaste \| antifaz text` |
| Restore the AI's answer, or a whole folder | `antifaz unmask respuesta.md` · `antifaz unmask ./caso-ia -o ./caso-final` · `antifaz unmask -` |
| See or export the table | `antifaz table` · `antifaz table -o tabla.xlsx` (.csv .html .md .json) |
| Mark a false positive | `antifaz exclude PERSONA_7` |
| Always mask a client or project | `antifaz add "Proyecto Atlas" --type PROYECTO` |

Every command has a Spanish alias: `anonimizar`, `texto`, `restaurar`, `tabla`, `excluir`,
`agregar`, `web`.

## How restoring works

antifaz does not need to know which document a text came from, or even that it was masked. It
reads the **markers**:

1. **Masking** gives every sensitive value a marker (`[PERSONA_1]`) and saves the pair *marker →
   real value* in the vault (`antifaz.vault`, encrypted). The vault is the only memory.
2. **Restoring** (`unmask`) scans a text (the AI's answer, a masked file, a file the AI created)
   for strings shaped like a marker: a known type and a number, such as `[PERSONA_1]`, `PERSONA_1`
   or `[PERSONA 1]`. It looks each one up in the vault and writes the real value in its place.
   Everything else is left exactly as it is.
3. **File and folder names** are restored the same way (`Contrato PERSONA_1.docx`).

What follows from it:

- **Restore with the same vault (and passphrase) you masked with.** The numbers only mean something
  inside one vault: another vault gives `[PERSONA_1]` to somebody else. Use one vault per case.
  For a folder, antifaz checks it: every vault has a random id, `ANTIFAZ.md` carries it, and
  `unmask` stops if the folder was masked with another vault (`--force` restores anyway). A single
  file or pasted text carries no id, so there nothing can warn you: keep the right vault at hand.
- **A marker that looks right but is not in the vault** (`[PERSONA_9]`, made up by the AI) is left
  as it is and listed. antifaz never guesses.
- **Where the output goes.** `antifaz mask` writes to `./masked` and `antifaz unmask` to `./restored`
  (`-o` changes it). `antifaz unmask respuesta.md` writes `./restored/respuesta.restored.md`;
  `antifaz unmask -` reads stdin and prints to stdout. The file you restore is never modified.

## Work with an AI on a folder

Masking is not only for *sending* documents: it is for *working* on them. Mask a folder, let the AI
read it and make whatever you need in it (a report, a spreadsheet, a script, a presentation), and
restore everything locally with the real data back. Nothing real ever reaches the AI.

```bash
antifaz mask ./caso -o ./caso-ia           # masked copy: same structure, masked file names, ANTIFAZ.md
# … work with Claude, ChatGPT or Copilot on ./caso-ia: it reads, creates and edits files there …
antifaz unmask ./caso-ia -o ./caso-final   # everything, with the real data back
```

- **Same structure, masked names.** `Contrato Ioana Popescu.docx` becomes `Contrato PERSONA_1.docx`
  and comes back with its real name. Files antifaz cannot mask (images, archives, executables) are
  not copied into the masked folder, and are listed so you know.
- **Instructions for the AI.** `ANTIFAZ.md` tells it how to use the markers and how many there are
  of each type, never their real values. Point your tool at it, or write it where the tool reads it
  by itself: `--guide CLAUDE.md` or `--guide AGENTS.md`. `--no-guide` skips it. It is never copied
  into the restored folder.
- **Everything the AI makes is restored:** Markdown, text, Word, Excel, PowerPoint, CSV, HTML, SVG,
  JSON, notebooks, SQL and code in the usual languages. Real values are escaped for where they
  land: a name with an apostrophe inside a Python or SQL string, an `&` in HTML, a quote in JSON.
  Anything else, such as images, is copied as it is.
- **Sloppy markers are recovered:** `PERSONA_1`, `persona_1`, `\[PERSONA_1\]` (Markdown),
  `[PERSONA 1]`. In code only `[PERSONA_1]` and `PERSONA_1` in capitals are restored, so a variable
  named `persona_1` stays a variable.
- **It tells you what needs a person:** markers the AI made up (`[PERSONA_9]` is not in the
  vault) and gaps it left for you (`[FALTA: el importe]`).

## The problem

- **Data you cannot paste.** Contracts, medical reports, payslips, court filings, HR emails: the
  documents where an AI helps most are full of DNIs, names, IBANs and addresses that must not leave
  your machine (GDPR, professional secrecy, your client's trust).
- **Redaction kills the context.** Blacking out everything with `XXXX` leaves the AI unable to tell
  the claimant from the defendant or the patient from the doctor. The answer gets worse.
- **Nothing consistent across documents.** A case is ten documents, not one. If "Ana Gil" is
  `PERSONA_1` in the claim and `PERSONA_4` in the emails, the AI cannot connect them.
- **Generic tools miss Spanish data.** English-first PII tools do not know a NIE from a CIF, the
  "D.ª" before a name, "SANCHIS MOLLÀ, VICENT" in a payslip, or that "Uxía" is a person.

## What's in the box

| | What it does |
|---|---|
| Typed markers | `[PERSONA_1]`, `[ORGANIZACION_2]`, `[DNI_1]`… The AI keeps the roles and the story; it only loses the identities. |
| Consistent across documents | One vault per case. "María López Torres", "MARÍA LÓPEZ", "la Sra. López Torres" and "López" (in a document where she appears) are all `[PERSONA_1]`; a phone written "612 34 56 78" and "612-345-678" is one `[TELEFONO_1]`. |
| Restore the answer | `unmask` puts the real values back, also when the AI drops the brackets (`PERSONA_1`), in text and in whole folders of files the AI made. |
| Equivalence table | Marker, real value, every variant found, how many times and in which documents, and which rule found it. Excel, CSV, HTML (searchable), Markdown or JSON. |
| Office files without breaking them | .docx and .pptx keep their formatting (a name split across bold and italic runs is still found), headers, footers, footnotes, comments and links; author metadata is removed. .xlsx cells are typed by their column header: under "Apellidos", "Torres" is a person. |
| Spanish data, checked | DNI, NIE, CIF, NSS, IBAN and CCC with their check digits; phones in every Spanish grouping; Spanish addresses with floor and door; court and medical record numbers after their label. |
| Ecuador and Colombia | Ecuadorian cédula and RUC and Colombian NIT with their check digits; cédulas, bank accounts, plates and case numbers by their label; mobiles and landlines of both countries; the addresses of Quito (`N24-123 y Colón`), Guayaquil (`Mz. 105 Solar 4`) and Colombian cities (`Calle 72 # 10-34`); S.A.S., Ltda. and Cía. Ltda. companies; names and places of both countries. Each country is one file in `src/countries/`. |
| Mexico | CURP, RFC and CLABE with their check digits; IMSS number, INE voter key, professional licence and plates by their label; phones (`55 1234 5678`, `(33) 3123-4567`); addresses with colonia, alcaldía and postal code (`Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, C.P. 03100`); amparo, toca and investigation-file numbers; S.A. de C.V., S. de R.L. de C.V., S.A.P.I., S.A.B. and A.C. companies; names and places of Mexico. |
| Argentina | CUIT, CUIL and CDI with their check digit, and CBU with the two of its blocks; CVU, aliases (`alias: juan.perez.mp`), a DNI said in a sentence, plates and case numbers (`Expte. N° 12345/2023`, `CUIJ`) by their label; phones with their area codes (`011 4567-8901`, `(0351) 456-7890`, `15 5123-4567`); addresses with floor and door, cross streets and barrio (`Av. Santa Fe 3421, 5° "B"`, `calle 7 N° 1234 entre 50 y 51`, and `domicilio en Bartolomé Mitre 434`, which has no "calle"); S.R.L. and S.A.I.C. companies; names and places of Argentina. |
| Encrypted vault | scrypt + AES-256-GCM, written atomically and readable only by you. |
| Local web page | `antifaz ui` for colleagues who do not use a terminal: paste, mask, copy, restore, files, table. Listens on 127.0.0.1 only, behind a random token. |

### What it detects

| Marker | Examples |
|---|---|
| `PERSONA` | D. Javier Martínez Ruiz · JOSÉ LUIS ZAMBRANO · Arrendataria: Ioana Popescu · Hola Marta, · soy Abdelkader Benali · SANCHIS MOLLÀ, VICENT · chat speakers |
| `ORGANIZACION` | Construcciones Cano Hermanos, S.L. · Grupo Atlas · Pérez & García Abogados (public bodies such as courts, AEAT or the Seguridad Social are kept: they are context, not personal data) |
| `DIRECCION` | C/ Alcalá 123, 4º B, 28009 · Rúa do Hórreo 27, 2º esq. · Polígono Industrial … nave 4 · 15702 Santiago · Av. Amazonas N24-123 y Colón · Carrera 7 # 71-21 Torre B |
| `DNI` `NIE` `CIF` `PASAPORTE` `NSS` `TARJETA_SANITARIA` | 12345678Z · X1234567L · B12345674 · 28/12345678/40 · CIP/TSI codes |
| `CEDULA` `RUC` `NIT` | 1708452196 (Ecuador, check digit) · C.C. 1.012.345.678 (Colombia, after its label) · RUC 1792345618001 · NIT 901.234.567-7 · INE voter key · cédula profesional 4567890 |
| `CURP` `RFC` | GOHM850312HJCMRN05 · GOHM8503121A8 (a person) · CME1503128A2 (a company), both with their check digit |
| `CUIT` | 20-12345678-6 · 30-70308853-4 · CUIL 27-12345678-0 (CUIT, CUIL and CDI are one number, with its check digit) |
| `IBAN` `CUENTA` `TARJETA` | ES91 2100 0418 4502 0005 1332 (also with a typo) · 20-digit CCC · Mexican CLABE · Argentine CBU (two check digits) and alias · card numbers (Luhn) |
| `TELEFONO` `EMAIL` `URL` `IP` | +34 612 34 56 78 · 91 456 78 90 · ana@gil.es |
| `EXPEDIENTE` | Procedimiento Ordinario 123/2024 · NIG · NHC · historia clínica · póliza · nº colegiado · 17230-2023-01234 · radicado 11001310300120250012300 |
| `MATRICULA` `REF_CATASTRAL` `FECHA_NACIMIENTO` | 1234 BCD · 20-character cadastral reference · fecha de nacimiento / data de naixement |

Names are found without a language model: titles, form labels, greetings, signatures, chat
speakers, self-introductions, and runs of capitalised words that start with one of 3,300 given
names or hold two of 7,100 surnames from the INE (Spain's statistics office) frequency lists, plus hand-made lists for Ecuador, Colombia, Mexico and Argentina.
Places that look like names ("Santiago de Compostela", "Palacio de la Magdalena") are kept.

## Measured results

Measured on 13 realistic Spanish documents with invented data, plus 5 texts with no personal data
(`npm run eval`, cases in [eval/](eval)): rental contracts, medical and discharge reports, a dismissal letter, a WhatsApp
export, a notarial deed in capitals, a court claim, HR emails, an accident report, a payslip, a
Galician discharge report, a Catalan neighbours' notice, a tax office request and a call-centre
transcript. **Coverage** is the share of sensitive strings (names, numbers, addresses…) that no
longer appear in the output; **context** is the share of strings that must survive (amounts,
dates, diagnoses, cities, legal terms) and still do.

| Set | Documents | Written | First run | Now |
|---|---|---|---|---|
| Development | 5 | while writing the rules | 91.3 % coverage (42/46) · 100 % context (25/25) | 100 % · 100 % |
| Holdout | 3 | before any tuning | 94.4 % (34/36) · 86.7 % (13/15) | 100 % · 100 % |
| Blind | 5 | after the rules were finished | 85.7 % (36/42) · 89.3 % (25/28) | 100 % · 100 % |
| Clean (no personal data) | 5 texts, 567 words | after the INE lexicon | 4 false positives | 0 |
| Ecuador and Colombia | 5 | together with the Ecuador and Colombia rules | 73.1 % coverage (49/67) · 90.0 % context (27/30), with the engine as it was before those rules | 100 % · 100 % |
| Mexico | 4 | together with the Mexican rules | 58.3 % coverage (35/60) · 96.4 % context (27/28), with the engine as it was before those rules | 100 % · 100 % |
| Argentina | 5 | together with the Argentine rules | 76.5 % coverage (65/85) · 97.1 % context (34/35), with the engine as it was before those rules | 100 % · 100 % |
| Clean, Latin America | 4 texts, 489 words | together with the rules | 1 | 0 |

### How these numbers were measured

- Every set was scored once as soon as it was written. The **first run** column is that score, and
  it is the honest estimate for documents antifaz has never seen: **roughly 85–95 % of the
  sensitive strings masked, and a few false positives per thousand words**.
- The failures of each first run were then fixed with general rules, never with case-specific
  ones: names in payslips ("SURNAMES, NAME"), Galician and Catalan labels, "soy X" in a phone call,
  towns that start with a given name, a public body taken for a company. After a fix, a set is no
  longer blind, so the **now** column only shows that nothing regressed. Every set runs in CI: a
  leak or a false positive fails the build.
- The Ecuador and Colombia set was written **together with** the rules, so its "now" column shows that the formats it was designed around are covered, not how well they generalise; there is no blind run for it yet. Its 73.1 % is the honest "before". Running it, and probing with other phrasings, found and fixed a salutation ("Señor Juez:") masked as a person, a cross street left visible, a company suffix cut in half and "C.A." (comunidad autónoma) read as a company in Spanish texts.
- The Mexico set follows the same logic: written together with the rules, so "now" is not a blind estimate, and its 58.3 % is the honest "before". Running it, and probing with other phrasings, found and fixed a street whose number was split in two ("calle 72" read as street "7" plus house "2"), a colonia that swallowed the next sentence, "A.C." ("antes de Cristo") read as a company or a street, two companies or two people joined by "y" read as one, and a marker's own word ("MATRICULA") counting as context.
- The Argentina set follows the same logic: written together with the rules, so its 76.5 % is the honest "before" and "now" is not a blind estimate. Running it, and probing with other phrasings, found and fixed the area code of a phone left visible when a nearby "llamar" boosted a shorter match, a list of towns ("Rosario y Salta", "Mar del Plata y Rosario") read as a couple of people because "Rosario" and "Mar" are also given names, the name of a municipality read as part of a person ("Rosario y Municipalidad"), "Av. 9 de Julio" with no house number read as "Av. 9", and, in Ecuador's rule, a second avenue taken for the cross street of the first ("Av. 9 de Julio 1000 y Av. de Mayo 500").
- The documents were written by the author of the rules. Real documents are messier: scans, tables
  pasted as text, nicknames, typos. **Always review the table before sharing a masked document**,
  and mark false positives with `antifaz exclude`.

## Configuration

An optional `antifaz.json` in the folder where you run it (or `-c file`):

```json
{
  "always": { "ORGANIZACION": ["Proyecto Atlas"], "PERSONA": ["El Rubio"] },
  "never": ["Hacienda"],
  "keepPublicBodies": true,
  "threshold": 0.5
}
```

`always` masks your own terms (clients, projects, nicknames) under any marker type, `never` keeps
terms in clear, `types` limits masking to some marker types, `threshold` (0–1) trades recall for
precision. `ANTIFAZ_VAULT` and `ANTIFAZ_PASSPHRASE` set the vault and its passphrase.

## Security and privacy

- **Pseudonymisation, not anonymisation.** Under the GDPR (art. 4.5) pseudonymised data is still
  personal data: the vault and the table can re-identify everyone. Keep them like the originals,
  never share them, never give them to an AI. The masked documents are what you share.
- **Nothing leaves your machine.** No network calls, no telemetry, no model downloads. The web
  page listens on 127.0.0.1 only and checks a random token and the `Host` header on every request.
- **Encrypted vault.** scrypt (N=2¹⁷) and AES-256-GCM, so a wrong passphrase fails with an error.
  Files are written atomically with owner-only permissions.
- **Office metadata.** Author, last editor, company and manager are removed from .docx, .pptx and
  .xlsx; title and subject are masked like the text.
- **Supply chain.** Zero runtime dependencies; releases published from GitHub Actions with npm
  provenance. See [SECURITY.md](SECURITY.md).

## Limitations

- **A marker comes back as the most complete form of a name.** "López" in a document is restored
  as "María López Torres" if that is the fullest form antifaz has seen for that person.
- **Gender and number.** An AI writing "el [PERSONA_1]" cannot know the person is a woman.
  `ANTIFAZ.md` asks for neutral forms, but proofread what comes back.
- **PDFs and images the AI generates cannot be restored.** Ask for .docx, .md or .html.
- **Text only.** Scanned PDFs need OCR first (`ocrmypdf -l spa in.pdf out.pdf`); images, photos
  and signatures inside documents are not touched. PDFs are read with poppler's `pdftotext` and
  written back as text.
- **Rules and dictionaries, not a model.** A rare foreign name alone in a sentence, with no title,
  label or greeting around it, can be missed. Its later mentions are found once it is in the vault.
- **Quasi-identifiers stay.** "The only cardiologist in a village of 300" can identify someone
  without a name. antifaz masks identifiers, not every detail of a story.
- **A single first name is only linked within its document.** "Marta" in another document gets its
  own marker, because linking it to "Marta Gil Ruiz" would be a guess.
- **Ecuador, Colombia, Mexico and Argentina are new.** Their name lists are hand-made (a few hundred given names and
  surnames each), not statistics like Spain's INE ones, so an uncommon name alone in a sentence is
  more likely to be missed. Colombian cédulas have no check digit: they are found after their label
  ("C.C.", "cédula…"), never by themselves. A bare 10-digit number starting with 3 is read as a mobile. In Mexico, a group of ten digits as `722 123 4567` is read as a phone, a bare CLABE-shaped number is only taken when its bank code exists (002–072, 102–168, 600–689, 706–722, 901–999) and its check digit fits, and a bare RFC when its date exists and its check digit fits (after the label "RFC" any shape is taken). In Argentina, a street written with no "calle" (`Bartolomé Mitre 434`) is found only after words that say where somebody lives ("domicilio en", "vive en"…), the CVU of a wallet and a DNI are found by their label and never by themselves (`12.345.678` is also an amount), a bare 11-digit number is taken for a CUIT only when its prefix and check digit fit (0.6 % of random numbers do), and a bare CBU needs both of its check digits (0.9 %).

## Roadmap

- **More of Latin America**, one country per file in `src/countries/`: Chile (RUT), Peru (DNI, RUC, CCI),
  then Uruguay, Bolivia, Paraguay, Venezuela and Central America.
- **Name statistics** from each country's civil registry, like the INE ones for Spain, to replace
  the hand-made lists of Ecuador, Colombia, Mexico and Argentina.

## Use it as a library

```ts
import { Masker, Vault } from "antifaz";

const vault = await Vault.open("caso.vault", process.env.ANTIFAZ_PASSPHRASE ?? null);
const masker = new Masker(vault, { never: ["Hacienda"] });
const { text, findings } = masker.mask(documento, "demanda.txt");
const answer = vault.restore(respuestaDeLaIA).text;
await vault.save();
```

## Development

```bash
npm ci
npm run verify   # types, Biome (lint + cognitive complexity), knip, jscpd, tests with coverage
npm run eval     # detection results; -- --show prints every masked case
npm run lexicon -- <folder with the INE CSV files>   # regenerate src/lexicon/ine.ts
```

The given names and surnames come from the INE (Instituto Nacional de Estadística), *Nombres y
apellidos más frecuentes*, Padrón continuo.

## License

[MIT](LICENSE) © Oscar Vinueza
