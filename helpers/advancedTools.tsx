import { PDFDocument, degrees } from "pdf-lib";
import JSZip from "jszip";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { downloadBlob, validateFile, PDF_LIMIT, ZIP_LIMIT } from "./fileProcessing";

function pdfBlob(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}
let sharedPdfWorker: Worker | null = null;

export function parsePageRanges(input: string, total: number): number[] {
  const pages = new Set<number>();
  for (const part of input.split(",").map(s => s.trim()).filter(Boolean)) {
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error("Format halaman tidak valid. Contoh: 1-3,5,7.");
    const start = Number(match[1]); const end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > total) throw new Error(`Nomor halaman harus berada di antara 1 dan ${total}.`);
    for (let n = start; n <= end; n++) pages.add(n - 1);
  }
  if (!pages.size) throw new Error("Masukkan setidaknya satu halaman.");
  return [...pages].sort((a,b)=>a-b);
}

export async function mergePdfs(files: File[]) {
  if (files.length < 2) throw new Error("Pilih minimal dua file PDF.");
  if(files.reduce((sum,file)=>sum+file.size,0)>200*1024*1024) throw new Error("Total ukuran PDF melebihi batas 200 MB.");
  const out = await PDFDocument.create();
  for (const file of files) { validateFile(file,"pdf"); const doc=await PDFDocument.load(await file.arrayBuffer()); const pages=await out.copyPages(doc,doc.getPageIndices()); pages.forEach(p=>out.addPage(p)); }
  return pdfBlob(await out.save());
}

export async function splitPdf(file: File, range: string) {
  validateFile(file,"pdf"); const source=await PDFDocument.load(await file.arrayBuffer());
  const selected=parsePageRanges(range,source.getPageCount()); const out=await PDFDocument.create();
  const pages=await out.copyPages(source,selected); pages.forEach(p=>out.addPage(p));
  return pdfBlob(await out.save());
}

export async function rotatePdf(file: File, angle: number) {
  validateFile(file,"pdf"); const doc=await PDFDocument.load(await file.arrayBuffer());
  doc.getPages().forEach(page=>page.setRotation(degrees((page.getRotation().angle+angle)%360)));
  return pdfBlob(await doc.save());
}

export async function imagesToPdf(files: File[]) {
  if (!files.length) throw new Error("Pilih minimal satu gambar.");
  if(files.reduce((sum,file)=>sum+file.size,0)>100*1024*1024) throw new Error("Total ukuran gambar melebihi batas 100 MB.");
  const doc=await PDFDocument.create();
  for (const file of files) {
    validateFile(file,"image");
    try {
      const bytes=await file.arrayBuffer();
      let image;
      if(file.type==="image/png") image=await doc.embedPng(bytes);
      else if(file.type==="image/jpeg"||file.type==="image/jpg") image=await doc.embedJpg(bytes);
      else {
        const bitmap=await createImageBitmap(file);
        if(bitmap.width*bitmap.height>40_000_000){bitmap.close();throw new Error("Gambar melebihi batas 40 megapiksel.");}
        const canvas=document.createElement("canvas"); canvas.width=bitmap.width; canvas.height=bitmap.height;
        const ctx=canvas.getContext("2d"); if(!ctx){bitmap.close();throw new Error("Canvas tidak tersedia pada browser.");}
        ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);bitmap.close();
        const converted=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Gagal mengonversi gambar.")),"image/jpeg",0.92));
        image=await doc.embedJpg(await converted.arrayBuffer());
        canvas.width=1;canvas.height=1;
      }
      const page=doc.addPage([image.width,image.height]); page.drawImage(image,{x:0,y:0,width:image.width,height:image.height});
    } catch (error) {
      if(error instanceof Error && /megapiksel|Canvas|mengonversi/.test(error.message)) throw error;
      throw new Error(`Tidak dapat membaca gambar "${file.name}". Coba simpan ulang sebagai JPG atau PNG, lalu pilih kembali.`);
    }
  }
  return pdfBlob(await doc.save());
}
export async function pdfToImages(file: File, scale=1.5) {
  validateFile(file,"pdf");
  const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
  if(!sharedPdfWorker){
    const workerModule="https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.worker.mjs";
    const workerScript=URL.createObjectURL(new Blob([`import "${workerModule}";`],{type:"text/javascript"}));
    sharedPdfWorker=new Worker(workerScript,{type:"module"});
  }
  pdfjs.GlobalWorkerOptions.workerPort=sharedPdfWorker;
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  if(pdf.numPages>40) throw new Error("Maksimal 40 halaman per proses untuk menjaga performa perangkat.");
  let totalPixels=0;
  const zip=pdf.numPages>1?new JSZip():null;
  let singlePage:Blob|null=null;
  for(let n=1;n<=pdf.numPages;n++){
    const page=await pdf.getPage(n); const viewport=page.getViewport({scale});
    totalPixels+=viewport.width*viewport.height;
    if(totalPixels>100_000_000) throw new Error("Resolusi total terlalu besar. Coba PDF dengan lebih sedikit halaman.");
    const canvas=document.createElement("canvas"); canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
    const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas tidak tersedia.");
    await page.render({canvas,canvasContext:ctx,viewport}).promise;
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Gagal merender halaman PDF.")),"image/png"));
    if(zip) zip.file(`page-${String(n).padStart(3,"0")}.png`,blob); else singlePage=blob;
    canvas.width=1; canvas.height=1;
  }
  if(singlePage) return singlePage;
  return await zip!.generateAsync({type:"blob"});
}
export async function resavePdf(file: File) {
  validateFile(file,"pdf");
  const doc=await PDFDocument.load(await file.arrayBuffer());
  return pdfBlob(await doc.save({useObjectStreams:true,addDefaultPage:false}));
}

export async function createZip(files: File[]) {
  if(!files.length) throw new Error("Pilih minimal satu file.");
  const total=files.reduce((sum,f)=>sum+f.size,0); if(total>ZIP_LIMIT) throw new Error("Total file melebihi batas 500 MB.");
  const zip=new JSZip();
  for(const file of files){const safe=file.name.replace(/[\\/]+/g,"_").replace(/^\.+/,"").slice(0,180)||"file";zip.file(safe,file);}
  return zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});
}

export async function extractZip(file: File) {
  if(file.size>ZIP_LIMIT) throw new Error("Arsip ZIP melebihi batas 500 MB.");
  const zip=await JSZip.loadAsync(file,{checkCRC32:true}); const entries=Object.values(zip.files).filter(entry=>!entry.dir);
  if(entries.length>500) throw new Error("Arsip berisi terlalu banyak file (maksimal 500).");
  const out=new JSZip(); let total=0;
  const extracted: Array<{name:string;blob:Blob}> = [];
  for(const entry of entries){
    const name=entry.name.replace(/\\/g,"/");
    if(name.startsWith("/")||name.split("/").some(part=>part==="..")||/^[a-zA-Z]:/.test(name)) throw new Error("Arsip berisi jalur file yang tidak aman.");
    const declaredSize=(entry as any)._data?.uncompressedSize;
    if(typeof declaredSize==="number" && (declaredSize>ZIP_LIMIT || total+declaredSize>ZIP_LIMIT)) throw new Error("Ukuran hasil ekstrak melebihi batas 500 MB.");
    const data=await entry.async("uint8array"); total+=data.byteLength;
    if(total>ZIP_LIMIT) throw new Error("Ukuran hasil ekstrak melebihi batas 500 MB.");
    out.file(name,data);
    const copy=new Uint8Array(data.length); copy.set(data);
    extracted.push({name,blob:new Blob([copy.buffer],{type:"application/octet-stream"})});
  }
  const archive=await out.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:1}});
  return {archive,files:extracted};
}

export async function makeQr(text: string) {
  if(!text.trim()) throw new Error("Masukkan teks atau tautan untuk QR Code.");
  if(text.length>2000) throw new Error("Teks terlalu panjang (maksimal 2.000 karakter).");
  return QRCode.toDataURL(text,{errorCorrectionLevel:"M",margin:2,width:900,color:{dark:"#111827",light:"#FFFFFF"}});
}

export function makeBarcode(value: string, format: string) {
  if(!value.trim()) throw new Error("Masukkan nilai barcode.");
  const canvas=document.createElement("canvas");
  try{JsBarcode(canvas,value,{format,displayValue:true,lineColor:"#111827",background:"#FFFFFF",margin:12});}
  catch{throw new Error(`Nilai tidak valid untuk format ${format}. Periksa jumlah digit dan karakter.`);}
  return canvas.toDataURL("image/png");
}

export function dataUrlBlob(dataUrl: string) { const [meta,raw]=dataUrl.split(","); const mime=meta.match(/data:(.*?);/)?.[1]||"application/octet-stream"; const binary=atob(raw); const bytes=new Uint8Array(binary.length); for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i); return new Blob([bytes],{type:mime}); }
export { downloadBlob };