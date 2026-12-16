# Changelog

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
