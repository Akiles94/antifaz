// Word (.docx) and PowerPoint (.pptx): every paragraph, header, footer, footnote, comment and
// tracked change is masked in place, keeping its formatting; author metadata is cleared.

import type { Replacement } from "../engine/masker.ts";
import { editAttribute, editElements, editParagraphs } from "./xml.ts";
import { readZip, writeZip, type ZipEntry } from "./zip.ts";

/** Masks (or restores) one piece of text; `header` is the column name of a table cell. */
export type Replace = (text: string, header?: string) => Replacement[];

const WORD_PARTS = /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes|comments\w*)\.xml$/u;
const SLIDE_PARTS = /^ppt\/(?:slides\/slide|notesSlides\/notesSlide)\d+\.xml$/u;
const AUTHOR_ATTRIBUTES = /\s(w:author|w:initials|w15:author|initials|name)="[^"]*"/gu;

const blank = (xml: string, element: string): string =>
  xml.replace(new RegExp(`(<${element}(?:\\s[^>]*)?>)[^<]*(</${element}>)`, "gu"), "$1$2");

/** Document properties: author and company cleared, title and subject masked. */
export function maskProperties(name: string, xml: string, replace: Replace): string | undefined {
  if (name !== "docProps/core.xml" && name !== "docProps/app.xml") return undefined;
  let out = xml;
  for (const e of ["dc:creator", "cp:lastModifiedBy", "Company", "Manager"]) out = blank(out, e);
  for (const e of ["dc:title", "dc:subject", "dc:description", "cp:keywords", "cp:category"])
    out = editElements(out, e, replace);
  return out;
}

function maskPart(name: string, xml: string, replace: Replace): string {
  const props = maskProperties(name, xml, replace);
  if (props !== undefined) return props;
  if (name.endsWith(".rels")) return editAttribute(xml, "Target", replace); // mailto: and web links
  if (WORD_PARTS.test(name)) {
    let out = editParagraphs(xml, {
      paragraph: "w:p",
      text: ["w:t", "w:delText"],
      separators: { "w:tab": "\t", "w:br": "\n", "w:cr": "\n" },
      replace: (text) => replace(text),
    });
    out = editElements(out, "w:instrText", replace); // field codes: HYPERLINK "mailto:…"
    return out.replace(/\s(w:author|w:initials)="[^"]*"/gu, ' $1="Autor"');
  }
  if (SLIDE_PARTS.test(name)) {
    return editParagraphs(xml, {
      paragraph: "a:p",
      text: ["a:t"],
      separators: { "a:br": "\n" },
      replace: (text) => replace(text),
    });
  }
  if (
    name === "word/people.xml" ||
    name === "ppt/commentAuthors.xml" ||
    name.startsWith("ppt/comments/")
  ) {
    return xml.replace(AUTHOR_ATTRIBUTES, ' $1="Autor"');
  }
  return xml;
}

export function processOffice(input: Buffer, replace: Replace): Buffer {
  const entries: ZipEntry[] = readZip(input).map((e) => {
    if (!/\.(?:xml|rels)$/u.test(e.name)) return e;
    const xml = e.data.toString("utf8");
    const out = maskPart(e.name, xml, replace);
    return out === xml ? e : { name: e.name, data: Buffer.from(out, "utf8") };
  });
  return writeZip(entries);
}
