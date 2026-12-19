// Check digits of Spanish identifiers. A value that passes its check digit is almost never a
// false positive, so it is masked with full confidence even without words around it.

import { onlyDigits } from "../text.ts";

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

/** DNI: 8 digits and a control letter ("12345678Z"). */
export function isValidDni(value: string): boolean {
  const m = /^(\d{8})([A-Z])$/u.exec(value.replace(/[\s.-]/gu, "").toUpperCase());
  return m !== null && DNI_LETTERS[Number(m[1]) % 23] === m[2];
}

/** NIE: X, Y or Z, 7 digits and a control letter ("X1234567L"). */
export function isValidNie(value: string): boolean {
  const m = /^([XYZ])(\d{7})([A-Z])$/u.exec(value.replace(/[\s.-]/gu, "").toUpperCase());
  if (m === null || m[1] === undefined) return false;
  const n = Number(`${"XYZ".indexOf(m[1])}${m[2]}`);
  return DNI_LETTERS[n % 23] === m[3];
}

/** CIF (NIF of a company): a letter, 7 digits and a control digit or letter ("B12345674"). */
export function isValidCif(value: string): boolean {
  const m = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/u.exec(
    value.replace(/[\s.-]/gu, "").toUpperCase(),
  );
  if (m === null || m[1] === undefined || m[2] === undefined || m[3] === undefined) return false;
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = Number(m[2][i]);
    if (i % 2 === 0) {
      const doubled = d * 2;
      sum += Math.floor(doubled / 10) + (doubled % 10);
    } else {
      sum += d;
    }
  }
  const digit = (10 - (sum % 10)) % 10;
  const letter = "JABCDEFGHI"[digit];
  const control = m[3];
  if ("PQRSNW".includes(m[1])) return control === letter;
  if ("ABEH".includes(m[1])) return control === String(digit);
  return control === String(digit) || control === letter;
}

/** Social Security number: province (2), number (8) and control (2): "28/12345678/90". */
export function isValidNss(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 12) return false;
  const province = Number(d.slice(0, 2));
  const number = Number(d.slice(2, 10));
  const base = number < 10_000_000 ? number + province * 10_000_000 : Number(d.slice(0, 10));
  return base % 97 === Number(d.slice(10));
}

/** Old 20-digit Spanish account number (CCC), with its two control digits. */
export function isValidCcc(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 20) return false;
  const weights = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6];
  const control = (digits: string): string => {
    const sum = [...digits].reduce((acc, c, i) => acc + Number(c) * (weights[i] ?? 0), 0);
    const r = 11 - (sum % 11);
    return String(r === 11 ? 0 : r === 10 ? 1 : r);
  };
  return control(`00${d.slice(0, 8)}`) + control(d.slice(10)) === d.slice(8, 10);
}

/** IBAN of any country, checked with the ISO 7064 mod-97 rule. */
export function isValidIban(value: string): boolean {
  const v = value.replace(/\s/gu, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/u.test(v)) return false;
  const rearranged = v.slice(4) + v.slice(0, 4);
  let remainder = 0;
  for (const c of rearranged) {
    const n = Number.parseInt(c, 36);
    remainder = Number(`${remainder}${n}`) % 97;
  }
  return remainder === 1;
}

/** Luhn checksum: the last digit completes the sum of the others, every second one doubled. */
export function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** Payment card number (Luhn), 13 to 19 digits. */
export function isValidCard(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length < 13 || d.length > 19 || /^(\d)\1+$/u.test(d)) return false;
  return luhn(d);
}
