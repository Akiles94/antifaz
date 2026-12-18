# Changelog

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
