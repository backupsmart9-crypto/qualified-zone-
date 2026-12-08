export const IMAGE_LIMIT = 25 * 1024 * 1024;
export const PDF_LIMIT = 100 * 1024 * 1024;
export const ZIP_LIMIT = 500 * 1024 * 1024;

export function validateFile(file: File, kind: "image" | "pdf" | "any") {
  const limit = kind === "image" ? IMAGE_LIMIT : kind === "pdf" ? PDF_LIMIT : ZIP_LIMIT;
  if (file.size > limit) throw new Error(`Ukuran file melewati batas ${Math.round(limit / 1024 / 1024)} MB.`);
  if (kind === "image") {
    const imageExtensions = /\\.(png|jpe?g|webp|gif|bmp|avif|heic|heif|tif?f)$/i;
    if (!file.type.startsWith("image/") && !imageExtensions.test(file.name)) {
      throw new Error("Pilih file gambar yang valid (JPG, PNG, WebP, GIF, BMP, AVIF, HEIC, atau TIFF).");
    }
  }
  if (kind === "pdf" && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Pilih dokumen PDF.");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function processImage(file: File, options: { width?: number; height?: number; quality?: number; format?: string; rotation?: number; flipX?: boolean; flipY?: boolean; crop?: {x:number;y:number;width:number;height:number} }) {
  validateFile(file, "image");
  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > 40_000_000) {
    bitmap.close();
    throw new Error("Gambar memiliki dimensi terlalu besar untuk diproses dengan aman (maksimal 40 megapiksel).");
  }
  const crop = options.crop;
  if (crop && (!Number.isFinite(crop.x) || !Number.isFinite(crop.y) || !Number.isFinite(crop.width) || !Number.isFinite(crop.height) || crop.x < 0 || crop.y < 0 || crop.width < 1 || crop.height < 1 || crop.x >= bitmap.width || crop.y >= bitmap.height || crop.x + crop.width > bitmap.width || crop.y + crop.height > bitmap.height)) {
    bitmap.close();
    throw new Error(`Area potong berada di luar gambar. Dimensi gambar: ${bitmap.width} × ${bitmap.height}px.`);
  }
  const sx = crop ? Math.max(0, Math.min(bitmap.width - 1, crop.x)) : 0;
  const sy = crop ? Math.max(0, Math.min(bitmap.height - 1, crop.y)) : 0;
  const sw = crop ? Math.max(1, Math.min(bitmap.width - sx, crop.width)) : bitmap.width;
  const sh = crop ? Math.max(1, Math.min(bitmap.height - sy, crop.height)) : bitmap.height;
  const width = Math.max(1, Math.min(12000, Math.round(options.width || sw)));
  const height = Math.max(1, Math.min(12000, Math.round(options.height || sh)));
  if (width * height > 40_000_000) {
    bitmap.close();
    throw new Error("Ukuran hasil terlalu besar. Maksimal 40 megapiksel.");
  }
  const canvas = document.createElement("canvas");
  const rotation = ((options.rotation || 0) % 360 + 360) % 360;
  canvas.width = rotation % 180 ? height : width;
  canvas.height = rotation % 180 ? width : height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung pemrosesan gambar.");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rotation * Math.PI / 180);
  ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
  ctx.drawImage(bitmap, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
  bitmap.close();
  const format = options.format || (file.type === "image/png" ? "image/png" : "image/jpeg");
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Gagal membuat gambar hasil.")), format, options.quality ?? 0.82));
  canvas.width = 1; canvas.height = 1;
  const ext = format.split("/")[1]?.replace("jpeg", "jpg") || "png";
  return { blob, filename: `${file.name.replace(/\.[^.]+$/, "")}-qualified.${ext}`, width: canvas.width, height: canvas.height };
}

export function createPassword(length: number, symbols: boolean) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789" + (symbols ? "!@#$%^&*()-_=+[]{}" : "");
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => alphabet[n % alphabet.length]).join("");
}