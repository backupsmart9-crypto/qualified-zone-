import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Document, Paragraph, Packer, TextRun } from "docx";
import * as XLSX from "xlsx";

function cleanText(value: string) {
  return value.replace(/\u0000/g, "").replace(/[\t ]+/g, " ").trim();
}
function wrapText(text: string, maxChars: number) {
  const words = text.split(/\s+/); const lines: string[] = []; let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars && line) { lines.push(line); line = word; }
    else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}
async function pdfText(file: File) {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Pilih file PDF yang valid.");
  if (file.size > 100 * 1024 * 1024) throw new Error("Ukuran PDF maksimal 100 MB.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  if (pdf.numPages > 200) throw new Error("Maksimal 200 halaman per proses.");
  const pages: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n); const content = await page.getTextContent();
    const items = content.items as Array<{str?:string; transform?:number[]}>;
    const rows: Array<{y:number;items:Array<{x:number;text:string}>}> = [];
    for (const item of items) {
      if (!item.str?.trim()) continue;
      const x = item.transform?.[4] ?? 0; const y = Math.round(item.transform?.[5] ?? 0);
      let row = rows.find(r => Math.abs(r.y-y) <= 3);
      if (!row) { row = {y,items:[]}; rows.push(row); }
      row.items.push({x,text:item.str.trim()});
    }
    pages.push(rows.sort((a,b)=>b.y-a.y).map(row => {
      const sorted = row.items.sort((a,b)=>a.x-b.x); let output = ""; let previousEnd = -1;
      for (const item of sorted) {
        const gap = previousEnd < 0 ? 0 : item.x-previousEnd;
        output += (output ? (gap > 22 ? "\t" : " ") : "") + item.text;
        previousEnd = item.x + Math.max(4,item.text.length*4);
      }
      return cleanText(output.replace(/\t/g,"  "));
    }).filter(Boolean).join("\n"));
  }
  return pages;
}
function makePdfFromLines(lines: string[], title: string) {
  return (async () => {
    const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    let page = doc.addPage([595.28, 841.89]); let y = 800;
    const addLine = (line: string, heading = false) => {
      if (y < 48) { page = doc.addPage([595.28,841.89]); y = 800; }
      page.drawText(line.replace(/[^\x20-\xFF]/g, "?").slice(0, 130), {x:42,y,size:heading?14:9,font:heading?bold:font,color:rgb(0.12,0.15,0.2),maxWidth:510});
      y -= heading ? 25 : 14;
    };
    addLine(title, true); y -= 8;
    for (const raw of lines) {
      if (!raw.trim()) { y -= 7; continue; }
      for (const line of wrapText(raw, 105)) addLine(line);
    }
    return new Blob([await doc.save()],{type:"application/pdf"});
  })();
}
export async function wordToPdf(file: File) {
  if (!file.name.toLowerCase().endsWith(".docx")) throw new Error("Format yang didukung adalah Word .docx. Simpan dokumen .doc lama ke .docx terlebih dahulu.");
  if (file.size > 50*1024*1024) throw new Error("Ukuran Word maksimal 50 MB.");
  const mammoth = await import("mammoth/mammoth.browser");
  const result = await mammoth.extractRawText({arrayBuffer: await file.arrayBuffer()});
  const lines = result.value.split(/\r?\n/).map(cleanText);
  if (!lines.some(Boolean)) throw new Error("Tidak ditemukan teks pada dokumen Word.");
  return makePdfFromLines(lines, file.name.replace(/\.docx$/i,""));
}
export async function pdfToWord(file: File) {
  const pages = await pdfText(file);
  const paragraphs: Paragraph[] = [];
  pages.forEach((page,index) => {
    if (index) paragraphs.push(new Paragraph({children:[new TextRun({text:"",break:1})]}));
    paragraphs.push(...page.split("\n").map(line => new Paragraph({children:[new TextRun(line)]})));
  });
  if (!paragraphs.length) throw new Error("Tidak ditemukan teks yang dapat diekspor. PDF hasil scan memerlukan OCR.");
  const doc = new Document({sections:[{properties:{},children:paragraphs}]});
  return Packer.toBlob(doc);
}
export async function pdfToExcel(file: File) {
  const pages = await pdfText(file); const rows: string[][] = [];
  pages.forEach((page,pageIndex) => {
    if (pageIndex) rows.push([]);
    for (const line of page.split("\n").filter(Boolean)) {
      const cells = line.split(/\t+|\s{2,}/).map(cleanText).filter(Boolean);
      rows.push(cells.length > 1 ? cells : [cleanText(line)]);
    }
  });
  if (!rows.length) throw new Error("Tidak ditemukan teks pada PDF. PDF hasil scan memerlukan OCR.");
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = Array.from({length:Math.max(1,...rows.map(r=>r.length))},(_,i)=>({wch:Math.min(40,Math.max(12,...rows.map(r=>String(r[i]||"").length+2)))}));
  XLSX.utils.book_append_sheet(workbook,sheet,"Hasil PDF");
  const bytes = XLSX.write(workbook,{bookType:"xlsx",type:"array"});
  return new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
export async function excelToPdf(file: File) {
  const name = file.name.toLowerCase();
  if (!/\.(xlsx|xls|csv)$/.test(name)) throw new Error("Pilih file Excel .xlsx, .xls, atau .csv.");
  if (file.size > 50*1024*1024) throw new Error("Ukuran Excel maksimal 50 MB.");
  const workbook = XLSX.read(await file.arrayBuffer(),{type:"array"});
  const lines: string[] = [];
  for (const sheetName of workbook.SheetNames) {
    lines.push("LEMBAR KERJA: " + sheetName);
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,raw:false,defval:""});
    if (rows.length > 5000) throw new Error("Maksimal 5.000 baris per lembar kerja.");
    for (const row of rows) lines.push((row as unknown[]).map(v=>String(v??"")).join("  |  "));
    lines.push("");
  }
  return makePdfFromLines(lines,file.name.replace(/\.(xlsx|xls|csv)$/i,""));
}
