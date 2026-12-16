# Security

## What antifaz does and does not do

- **No runtime dependencies.** The published package contains its own compiled code and nothing
  else. PDFs are read with poppler's `pdftotext`, only if you have it and only for PDF files.
- **No install scripts, no network calls, no telemetry, no model.** Detection is rules and
  dictionaries that ship with the package.
- **The web page is local.** `antifaz ui` listens on 127.0.0.1 only. Every request must carry the
  random token printed at start and a local `Host` header, so other sites and DNS rebinding cannot
  reach it. Responses carry a restrictive Content-Security-Policy.
- **The vault is encrypted.** scrypt (N=2¹⁷, r=8, p=1) derives a key from your passphrase, and
  AES-256-GCM encrypts and authenticates the vault. It is written atomically with owner-only
  permissions (0600 on Unix). `--no-encrypt` exists for tests; do not use it with real data.
- **Signed provenance.** Releases are published from GitHub Actions with npm provenance, so you can
  check that a version was built from this repository (`npm audit signatures`).

## What you are responsible for

- The **vault** and the **equivalence table** hold the real data and can re-identify everyone in
  the masked documents. Store them like the originals, and never share them or give them to an AI.
- antifaz finds most personal data, not all of it (see *Measured results* in the README). Review
  the table, and read a masked document before you share it.
- Masked documents are pseudonymised, not anonymised: under the GDPR they are still personal data
  for whoever holds the vault.

## Supported versions

Only the latest minor release receives security fixes while the project is in `0.x`.

## Reporting a vulnerability

Please report it privately through GitHub: **Security → Report a vulnerability** in this
repository. Do not open a public issue. You will get an answer within 7 days, and a fix or a
mitigation plan as soon as the issue is confirmed.

A personal data pattern that antifaz misses is not a vulnerability: open a normal issue with an
invented example.
