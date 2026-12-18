// Small Office files built by hand for the tests (no binary fixtures in the repository).

import { writeZip } from "../zip.ts";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

function zip(files: Record<string, string>): Buffer {
  return writeZip(
    Object.entries(files).map(([name, xml]) => ({ name, data: Buffer.from(xml, "utf8") })),
  );
}

/** A .docx whose name is split across runs, with a header, a mailto link and an author. */
export function docx(): Buffer {
  return zip({
    "[Content_Types].xml": `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`,
    "word/document.xml": `<?xml version="1.0"?><w:document ${W}><w:body><w:p><w:r><w:t xml:space="preserve">Paciente </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Ana Belén </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>Cordero Vélez</w:t></w:r><w:r><w:t>, DNI 12345678Z &amp; tel. 612 345 678.</w:t></w:r></w:p><w:p><w:r><w:t>Sin datos.</w:t></w:r></w:p></w:body></w:document>`,
    "word/header1.xml": `<?xml version="1.0"?><w:hdr ${W}><w:p><w:r><w:t>Expediente de Ana Cordero</w:t></w:r></w:p></w:hdr>`,
    "word/_rels/document.xml.rels": `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Type="hyperlink" Target="mailto:ana.cordero@gmail.com" TargetMode="External"/></Relationships>`,
    "docProps/core.xml": `<?xml version="1.0"?><cp:coreProperties xmlns:cp="c" xmlns:dc="d"><dc:creator>Luis Ortega</dc:creator><cp:lastModifiedBy>Luis Ortega</cp:lastModifiedBy><dc:title>Informe de Ana Belén Cordero Vélez</dc:title></cp:coreProperties>`,
  });
}

/** A .xlsx with a header row, shared strings, a phone number under "Teléfono", an amount and a bare surname. */
export function xlsx(): Buffer {
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  return zip({
    "xl/workbook.xml": `<?xml version="1.0"?><workbook ${ns}><sheets><sheet name="Clientes" sheetId="1"/></sheets></workbook>`,
    "xl/sharedStrings.xml": `<?xml version="1.0"?><sst ${ns}><si><t>Nombre</t></si><si><t>Teléfono</t></si><si><t>Ciudad</t></si><si><t>Torres</t></si><si><t>Madrid</t></si><si><t>Llamar a Pedro Salazar</t></si><si><t>Importe</t></si></sst>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0"?><worksheet ${ns}><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>6</v></c></row><row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><v>612345678</v></c><c r="C2" t="s"><v>4</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Lucía Gil</t></is></c><c r="B3"><v>699111222</v></c><c r="C3" t="s"><v>5</v></c><c r="D3"><v>1500</v></c></row></sheetData></worksheet>`,
  });
}

/** A minimal .docx with one paragraph per string, each split in two runs. */
export function docxOf(paragraphs: string[]): Buffer {
  const body = paragraphs
    .map((text) => {
      const half = Math.floor(text.length / 2);
      const run = (t: string) => `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`;
      return `<w:p>${run(text.slice(0, half))}${run(text.slice(half))}</w:p>`;
    })
    .join("");
  return zip({
    "[Content_Types].xml": `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`,
    "word/document.xml": `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`,
  });
}
