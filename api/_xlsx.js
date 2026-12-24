// Crea un archivo Excel simple, sin programas externos. El texto va como texto: nunca como fórmula.
import { crc32 } from 'node:zlib';
const esc = x => String(x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', O = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
export function xlsx(filas) {
  const hoja = filas.map((f, i) => `<row r="${i + 1}">${f.map((v, j) => { const r = 'ABCDEFGHIJ'[j] + (i + 1), s = i ? '' : ' s="1"'; return typeof v === 'number' ? `<c r="${r}"${s}><v>${v}</v></c>` : `<c r="${r}" t="inlineStr"${s}><is><t xml:space="preserve">${esc(v)}</t></is></c>`; }).join('')}</row>`).join('');
  return zip({
    '[Content_Types].xml': `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="${M}" xmlns:r="${O}"><sheets><sheet name="Correos" sheetId="1" r:id="r1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${O}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="38" customWidth="1"/><col min="2" max="2" width="26" customWidth="1"/><col min="3" max="6" width="18" customWidth="1"/></cols><sheetData>${hoja}</sheetData><autoFilter ref="A1:F${filas.length}"/></worksheet>`
  });
}
function zip(a) {
  const c = [], d = []; let pos = 0;
  for (const [n, t] of Object.entries(a)) {
    const nb = Buffer.from(n), b = Buffer.from(t), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(0x5a21, 8); h.writeUInt32LE(crc32(b), 10); h.writeUInt32LE(b.length, 14); h.writeUInt32LE(b.length, 18); h.writeUInt16LE(nb.length, 22);
    const l = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), h, nb, b]), e = Buffer.alloc(14); e.writeUInt32LE(pos, 10);
    c.push(l); d.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, e, nb])); pos += l.length;
  }
  const dir = Buffer.concat(d), f = Buffer.alloc(22); f.write('PK\x05\x06', 0, 'latin1'); f.writeUInt16LE(d.length, 8); f.writeUInt16LE(d.length, 10); f.writeUInt32LE(dir.length, 12); f.writeUInt32LE(pos, 16);
  return Buffer.concat([...c, dir, f]);
}
