import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, FileImage, LockKeyhole, RefreshCw, ShieldCheck, Upload, X, Copy, Palette, FileText, QrCode, ScanLine } from "lucide-react";
import { Button } from "../components/Button";
import { FileDropzone } from "../components/FileDropzone";
import { ThemeModeSwitch } from "../components/ThemeModeSwitch";
import { createPassword, downloadBlob, processImage, validateFile } from "../helpers/fileProcessing";
import styles from "./tools.$tool.module.css";

const imageTools = ["compress-image","resize-image","convert-image","rotate-image","crop-image"];
const labels: Record<string,string> = {
 "compress-image":"Kompres Gambar","resize-image":"Ubah Ukuran Gambar","convert-image":"Konversi Gambar","rotate-image":"Putar Gambar","crop-image":"Potong Gambar",
 "merge-pdf":"Gabungkan PDF","split-pdf":"Pisahkan PDF","rotate-pdf":"Putar Halaman PDF","pdf-to-images":"PDF ke Gambar","images-to-pdf":"Gambar ke PDF","optimize-pdf":"Simpan Ulang PDF",
 "create-zip":"Buat ZIP","extract-zip":"Ekstrak ZIP","qr-generator":"QR Code Generator","barcode-generator":"Barcode Generator","password-generator":"Password Generator","color-picker":"Color Picker"
};
const accepts: Record<string,string> = {
 "compress-image":"image/*","resize-image":"image/*","convert-image":"image/*","rotate-image":"image/*","crop-image":"image/*",
 "merge-pdf":".pdf,application/pdf","split-pdf":".pdf,application/pdf","rotate-pdf":".pdf,application/pdf","pdf-to-images":".pdf,application/pdf","images-to-pdf":"image/*","optimize-pdf":".pdf,application/pdf",
 "create-zip":"*/*","extract-zip":".zip,application/zip","color-picker":"image/*"
};

export default function ToolPage() {
 const {tool=""}=useParams();
 const [files,setFiles]=useState<File[]>([]);
 const [width,setWidth]=useState("1200"); const [height,setHeight]=useState("1200");
 const [cropX,setCropX]=useState("0"); const [cropY,setCropY]=useState("0"); const [cropWidth,setCropWidth]=useState("500"); const [cropHeight,setCropHeight]=useState("500");
 const [quality,setQuality]=useState("82"); const [format,setFormat]=useState("image/jpeg"); const [rotation,setRotation]=useState("90");
 const [flipX,setFlipX]=useState(false); const [flipY,setFlipY]=useState(false);
 const [range,setRange]=useState("1-2"); const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [success,setSuccess]=useState("");
 const [password,setPassword]=useState(""); const [passwordLength,setPasswordLength]=useState("20"); const [symbols,setSymbols]=useState(true);
 const [text,setText]=useState(""); const [barcodeFormat,setBarcodeFormat]=useState("CODE128"); const [generatedUrl,setGeneratedUrl]=useState("");
 const [color,setColor]=useState("#2563eb"); const [palette,setPalette]=useState<string[]>([]);
 const [extractedFiles,setExtractedFiles]=useState<Array<{name:string;blob:Blob}>>([]);
 const isImage=imageTools.includes(tool); const title=labels[tool]||({ "word-to-pdf":"Word ke PDF","pdf-to-word":"PDF ke Word","pdf-to-excel":"PDF ke Excel","excel-to-pdf":"Excel ke PDF" } as Record<string,string>)[tool]||"Tools Qualified Zone";
 const maxFiles=["merge-pdf","images-to-pdf","create-zip"].includes(tool)?30:tool==="extract-zip"?1:tool==="split-pdf"||tool==="rotate-pdf"||tool==="pdf-to-images"?1:1;
 const accept=accepts[tool]||(({ "word-to-pdf":".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document","pdf-to-word":".pdf,application/pdf","pdf-to-excel":".pdf,application/pdf","excel-to-pdf":".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } as Record<string,string>)[tool]||"*/*");
 const subtitle=tool==="word-to-pdf"?"Word .docx · Maksimal 50 MB":tool==="excel-to-pdf"?"Excel .xlsx, .xls, CSV · Maksimal 50 MB":isImage||tool==="color-picker"?"PNG, JPG, WebP · Maksimal 25 MB per file":tool.includes("pdf")?"PDF · Maksimal 100 MB per file":tool==="word-to-pdf"?"Word .docx · Maksimal 50 MB":tool==="excel-to-pdf"?"Excel .xlsx, .xls, CSV · Maksimal 50 MB":tool.includes("zip")?"ZIP / file umum · Maksimal 500 MB total":"Pilih file dari perangkat";

 const selectFiles=(selected:File[])=>{setError("");setSuccess("");setFiles(selected);setExtractedFiles([]);setPalette([]);};
 const run=async()=>{
  setBusy(true);setError("");setSuccess("");setGeneratedUrl("");
  try{
   if(isImage){
    if(!files[0])throw new Error("Pilih gambar terlebih dahulu.");
    const opts:any={};
    if(tool==="resize-image"){opts.width=Number(width);opts.height=Number(height);if(opts.width<1||opts.height<1)throw new Error("Lebar dan tinggi harus lebih dari nol.");}
    if(tool==="compress-image"){opts.quality=Number(quality)/100;opts.format="image/webp";}
    if(tool==="convert-image")opts.format=format;
    if(tool==="rotate-image"){opts.rotation=Number(rotation);opts.flipX=flipX;opts.flipY=flipY;}
    if(tool==="crop-image"){opts.crop={x:Number(cropX),y:Number(cropY),width:Number(cropWidth),height:Number(cropHeight)};}
    const result=await processImage(files[0],opts);downloadBlob(result.blob,result.filename);
    setSuccess(`Selesai · ${result.width} × ${result.height}px · ${(result.blob.size/1024).toFixed(1)} KB. File diunduh.`);
   } else if(tool==="word-to-pdf"){const {wordToPdf}=await import("../helpers/documentTools");const blob=await wordToPdf(files[0]);downloadBlob(blob,"qualified-word.pdf");setSuccess("Dokumen Word berhasil dikonversi menjadi PDF.");}\n   else if(tool==="pdf-to-word"){const {pdfToWord}=await import("../helpers/documentTools");const blob=await pdfToWord(files[0]);downloadBlob(blob,"qualified-document.docx");setSuccess("Teks PDF berhasil diekspor ke Word. Periksa kembali tata letak dokumen.");}\n   else if(tool==="pdf-to-excel"){const {pdfToExcel}=await import("../helpers/documentTools");const blob=await pdfToExcel(files[0]);downloadBlob(blob,"qualified-data.xlsx");setSuccess("Teks PDF berhasil disusun ke Excel. Periksa kembali pemisahan kolom dan angka.");}\n   else if(tool==="excel-to-pdf"){const {excelToPdf}=await import("../helpers/documentTools");const blob=await excelToPdf(files[0]);downloadBlob(blob,"qualified-spreadsheet.pdf");setSuccess("Lembar kerja Excel berhasil diekspor ke PDF.");}\n   else if(tool==="merge-pdf"){const {mergePdfs}=await import("../helpers/advancedTools");const blob=await mergePdfs(files);downloadBlob(blob,"qualified-merged.pdf");setSuccess("PDF berhasil digabung dan diunduh.");}
   else if(tool==="split-pdf"){const {splitPdf}=await import("../helpers/advancedTools");const blob=await splitPdf(files[0],range);downloadBlob(blob,"qualified-pages.pdf");setSuccess("Halaman PDF berhasil diekstrak.");}
   else if(tool==="rotate-pdf"){const {rotatePdf}=await import("../helpers/advancedTools");const blob=await rotatePdf(files[0],Number(rotation));downloadBlob(blob,"qualified-rotated.pdf");setSuccess("Semua halaman PDF berhasil diputar.");}
   else if(tool==="images-to-pdf"){const {imagesToPdf}=await import("../helpers/advancedTools");const blob=await imagesToPdf(files);downloadBlob(blob,"qualified-images.pdf");setSuccess("Gambar berhasil disusun menjadi PDF.");}
   else if(tool==="pdf-to-images"){const {pdfToImages}=await import("../helpers/advancedTools");const blob=await pdfToImages(files[0]);const single=blob.type==="image/png";downloadBlob(blob,single?"qualified-page.png":"qualified-pages.zip");setSuccess(single?"Halaman PDF berhasil dirender dan diunduh sebagai PNG.":"Semua halaman PDF berhasil dirender sebagai PNG di dalam ZIP.");}
   else if(tool==="optimize-pdf"){const {resavePdf}=await import("../helpers/advancedTools");const blob=await resavePdf(files[0]);downloadBlob(blob,"qualified-resaved.pdf");setSuccess(`PDF berhasil disimpan ulang. Ukuran awal ${(files[0].size/1024).toFixed(1)} KB; hasil ${(blob.size/1024).toFixed(1)} KB. Tidak ada jaminan ukuran lebih kecil.`);}
   else if(tool==="create-zip"){const {createZip}=await import("../helpers/advancedTools");const blob=await createZip(files);downloadBlob(blob,"qualified-files.zip");setSuccess("Arsip ZIP berhasil dibuat.");}
   else if(tool==="extract-zip"){const {extractZip}=await import("../helpers/advancedTools");const result=await extractZip(files[0]);setExtractedFiles(result.files);downloadBlob(result.archive,"qualified-extracted-files.zip");setSuccess(`${result.files.length} file berhasil diekstrak. Unduh satu per satu dari daftar atau ambil semua sebagai ZIP.`);}
  }catch(e){setError(e instanceof Error?e.message:"Proses gagal. Periksa file dan coba lagi.");}
  finally{setBusy(false);}
 };
 const generatePassword=()=>{setPassword(createPassword(Math.min(128,Math.max(8,Number(passwordLength)||20)),symbols));setError("");};
 const generateCode=async()=>{try{setError("");const {makeQr,makeBarcode}=await import("../helpers/advancedTools");const url=tool==="qr-generator"?await makeQr(text):null; if(url){setGeneratedUrl(url);return;}const data=makeBarcode(text,barcodeFormat);setGeneratedUrl(data);}catch(e){setError(e instanceof Error?e.message:"Tidak dapat membuat kode.");}};
 const extractPalette=async()=>{try{if(!files[0])throw new Error("Pilih gambar terlebih dahulu.");validateFile(files[0],"image");const bitmap=await createImageBitmap(files[0]);const canvas=document.createElement("canvas");canvas.width=40;canvas.height=40;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas tidak tersedia.");ctx.drawImage(bitmap,0,0,40,40);bitmap.close();const data=ctx.getImageData(0,0,40,40).data;const counts=new Map<string,number>();for(let i=0;i<data.length;i+=16){const key=[data[i],data[i+1],data[i+2]].map(v=>Math.round(v/32)*32).map(v=>Math.min(255,v)).map(v=>v.toString(16).padStart(2,"0")).join("");counts.set("#"+key,(counts.get("#"+key)||0)+1);}setPalette([...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([c])=>c));}catch(e){setError(e instanceof Error?e.message:"Gagal mengambil palet warna.");}};
 const titleDescription=useMemo(()=>tool==="word-to-pdf"?"Konversi dokumen Word .docx menjadi PDF. Pemrosesan lokal di browser; tata letak kompleks dapat disederhanakan.":tool==="pdf-to-word"?"Ekspor teks PDF menjadi dokumen Word .docx yang dapat diedit. PDF hasil scan memerlukan OCR.":tool==="pdf-to-excel"?"Ekstrak teks PDF ke lembar kerja Excel. Tabel kompleks mungkin perlu dirapikan setelah konversi.":tool==="excel-to-pdf"?"Ekspor isi lembar kerja Excel menjadi PDF. Data dan teks diekspor; tampilan visual kompleks dapat disederhanakan.":isImage?"Atur gambar langsung di browser. File tidak dikirim ke server.":tool==="optimize-pdf"?"Simpan ulang struktur PDF. Ukuran file hasil tidak dijamin lebih kecil.":tool.includes("pdf")?"Kelola dokumen PDF di browser. File tetap berada di perangkatmu.":tool.includes("zip")?"Buat atau ekstrak arsip ZIP secara lokal dengan pemeriksaan jalur file.":tool.includes("generator")?"Buat kode yang dapat diunduh sebagai gambar PNG.":tool==="password-generator"?"Buat kata sandi acak menggunakan Web Crypto di browser.":"Pilih warna atau ambil palet warna dari gambar.",[tool,isImage]);
 const documentTools=["word-to-pdf","pdf-to-word","pdf-to-excel","excel-to-pdf"];\n const needsFiles=isImage||tool.includes("pdf")||tool.includes("zip")||tool==="color-picker"||documentTools.includes(tool);
 const retiredTools=["resize-image","rotate-image","crop-image","optimize-pdf","create-zip","extract-zip","password-generator","color-picker"];
 if(retiredTools.includes(tool)) return <main className={styles.page}><header className={styles.header}><Link to="/" className={styles.back}><ArrowLeft size={17}/> Kembali ke tools</Link><Link to="/" className={styles.brand}>qualified<span>zone</span></Link><ThemeModeSwitch/></header><section className={styles.content}><div className={styles.eyebrow}>QUALIFIED ZONE / TOOL REMOVED</div><h1>Tool tidak tersedia.</h1><p className={styles.intro}>Fitur ini sudah tidak tersedia di Qualified Zone. Silakan pilih tool lain dari katalog.</p><div className={styles.panel}><Link to="/" className={styles.run} style={{textDecoration:"none"}}><ArrowLeft size={17}/> Kembali ke semua tools</Link></div></section></main>;
 return <main className={styles.page}>
  <title>{`${title} | Qualified Zone`}</title>
  <meta name="description" content={titleDescription}/>
  <header className={styles.header}><Link to="/" className={styles.back}><ArrowLeft size={17}/> Kembali ke tools</Link><Link to="/" className={styles.brand}>qualified<span>zone</span></Link><ThemeModeSwitch/></header>
  <section className={styles.content}>
   <div className={styles.eyebrow}>QUALIFIED ZONE / {isImage?"IMAGE TOOLS":tool.includes("pdf")?"PDF TOOLS":tool.includes("zip")?"ARCHIVE TOOLS":"UTILITIES"}</div>
   <h1>{title}</h1><p className={styles.intro}>{titleDescription}</p>
   <div className={styles.panel}>
    {needsFiles&&<><FileDropzone accept={accept} maxFiles={maxFiles} maxSize={tool.includes("pdf")?100*1024*1024:tool.includes("zip")?500*1024*1024:documentTools.includes(tool)?50*1024*1024:25*1024*1024} onFilesSelected={selectFiles} title="Pilih atau jatuhkan file di sini" subtitle={subtitle} /><div className={styles.fileList}>{files.map((f,i)=><div className={styles.fileRow} key={f.name+i}><FileImage size={17}/><span>{f.name} · {(f.size/1024/1024).toFixed(2)} MB</span><button onClick={()=>setFiles(old=>old.filter((_,n)=>n!==i))} aria-label="Hapus file"><X size={16}/></button></div>)}</div></>}
    {tool==="resize-image"&&<div className={styles.fields}><label>Lebar (px)<input type="number" min="1" max="12000" value={width} onChange={e=>setWidth(e.target.value)}/></label><label>Tinggi (px)<input type="number" min="1" max="12000" value={height} onChange={e=>setHeight(e.target.value)}/></label></div>}
    {tool==="compress-image"&&<label className={styles.range}>Kualitas <b>{quality}%</b><input type="range" min="20" max="100" value={quality} onChange={e=>setQuality(e.target.value)}/><small>Kualitas lebih rendah biasanya menghasilkan file lebih kecil.</small></label>}
    {tool==="convert-image"&&<label className={styles.field}>Format hasil<select value={format} onChange={e=>setFormat(e.target.value)}><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>}
    {(tool==="rotate-image"||tool==="rotate-pdf")&&<label className={styles.field}>Sudut rotasi<select value={rotation} onChange={e=>setRotation(e.target.value)}><option value="90">90° searah jarum jam</option><option value="180">180°</option><option value="270">90° berlawanan jarum jam</option></select></label>}
    {tool==="rotate-image"&&<div className={styles.fields}><label className={styles.check}><input type="checkbox" checked={flipX} onChange={e=>setFlipX(e.target.checked)}/> Balik horizontal</label><label className={styles.check}><input type="checkbox" checked={flipY} onChange={e=>setFlipY(e.target.checked)}/> Balik vertikal</label></div>}
    {tool==="crop-image"&&<div className={styles.fields}><label>Lebar potongan (px)<input type="number" min="1" value={cropWidth} onChange={e=>setCropWidth(e.target.value)}/></label><label>Tinggi potongan (px)<input type="number" min="1" value={cropHeight} onChange={e=>setCropHeight(e.target.value)}/></label><label>Posisi X (px)<input type="number" min="0" value={cropX} onChange={e=>setCropX(e.target.value)}/></label><label>Posisi Y (px)<input type="number" min="0" value={cropY} onChange={e=>setCropY(e.target.value)}/></label></div>}
    {(tool==="split-pdf")&&<label className={styles.field}>Rentang halaman (contoh: 1-3,5,7)<input value={range} onChange={e=>setRange(e.target.value)}/></label>}
    {tool==="password-generator"&&<><label className={styles.field}>Panjang password (8–128)<input type="number" min="8" max="128" value={passwordLength} onChange={e=>setPasswordLength(e.target.value)}/></label><label className={styles.check}><input type="checkbox" checked={symbols} onChange={e=>setSymbols(e.target.checked)}/> Sertakan simbol</label><Button className={styles.run} onClick={generatePassword}>Buat password <LockKeyhole size={17}/></Button>{password&&<div className={styles.passwordResult}><code>{password}</code><Button variant="outline" onClick={()=>navigator.clipboard.writeText(password)}><Copy size={15}/> Salin</Button></div>}</>}
    {(tool==="qr-generator"||tool==="barcode-generator")&&<><label className={styles.field}>{tool==="qr-generator"?"Teks atau tautan":"Nilai barcode"}<input value={text} onChange={e=>setText(e.target.value)} placeholder={tool==="qr-generator"?"https://contoh.com":"Masukkan angka atau teks"}/></label>{tool==="barcode-generator"&&<label className={styles.field}>Format barcode<select value={barcodeFormat} onChange={e=>setBarcodeFormat(e.target.value)}>{["CODE128","CODE39","EAN13","UPC"].map(v=><option key={v}>{v}</option>)}</select></label>}<Button className={styles.run} onClick={generateCode}>Buat kode <QrCode size={17}/></Button>{generatedUrl&&<div className={styles.generated}><img src={generatedUrl} alt="Hasil kode"/><Button variant="outline" onClick={async()=>{const {dataUrlBlob}=await import("../helpers/advancedTools");downloadBlob(dataUrlBlob(generatedUrl),tool==="qr-generator"?"qualified-qr.png":"qualified-barcode.png");}}><Download size={16}/> Unduh PNG</Button></div>}</>}
    {tool==="color-picker"&&<><label className={styles.field}>Pilih warna<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><div className={styles.colorValue}><span style={{background:color}}/><code>{color.toUpperCase()}</code><Button variant="outline" onClick={()=>navigator.clipboard.writeText(color.toUpperCase())}>Salin HEX</Button></div><Button variant="outline" onClick={extractPalette} disabled={!files.length}><Palette size={16}/> Ambil palet dari gambar</Button>{palette.length>0&&<div className={styles.palette}>{palette.map(c=><button key={c} style={{background:c}} title={c} onClick={()=>setColor(c)}/>)}</div>}</>}
   {needsFiles&&<Button className={styles.run} disabled={!files.length||busy} onClick={run}>{busy?<><RefreshCw size={17}/> Memproses...</>:<>Proses & unduh <Download size={17}/></>}</Button>}
   {tool==="extract-zip"&&extractedFiles.length>0&&<div className={styles.extracted}><b>File hasil ekstraksi ({extractedFiles.length})</b>{extractedFiles.map((item,index)=><div className={styles.fileRow} key={item.name+index}><FileText size={16}/><span>{item.name}</span><Button size="sm" variant="outline" onClick={()=>downloadBlob(item.blob,item.name.split("/").pop()||"extracted-file")}>Unduh</Button></div>)}</div>}
    {error&&<div className={styles.error} role="alert">{error}</div>}{success&&<div className={styles.success} role="status">{success}</div>}
   </div>
   <div className={styles.privacy}><ShieldCheck size={18}/><span><b>Pemrosesan lokal</b> · File diproses di browser, tidak diunggah atau disimpan di server.</span></div>
  </section>
 </main>;
}