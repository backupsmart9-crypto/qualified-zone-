import { segmentForeground } from "@imgly/background-removal";

type DecodedImage = { source: CanvasImageSource; width: number; height: number; cleanup: () => void };

async function readFileBytes(file: File): Promise<ArrayBuffer> {
  try {
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength) return bytes;
  } catch (error) {
    console.warn("[Qualified Zone] arrayBuffer read failed; trying FileReader", error);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => reader.result instanceof ArrayBuffer && reader.result.byteLength
      ? resolve(reader.result) : reject(new Error("FileReader tidak menghasilkan data gambar."));
    reader.onerror = () => reject(reader.error || new Error("Browser tidak memiliki izin membaca file."));
    reader.onabort = () => reject(new Error("Pembacaan file dibatalkan."));
    reader.readAsArrayBuffer(file);
  });
}

async function decodeBlob(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      if (bitmap.width && bitmap.height) return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
      bitmap.close();
    } catch (error) {
      console.warn("[Qualified Zone] createImageBitmap failed; trying data URL", error);
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error("Gambar tidak dapat didekode oleh browser."));
    reader.onload = () => {
      const image = new Image();
      image.onload = () => image.naturalWidth && image.naturalHeight
        ? resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, cleanup: () => undefined })
        : reject(new Error("Dimensi gambar kosong."));
      image.onerror = () => reject(new Error("Browser tidak dapat mendekode data gambar."));
      image.src = String(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

async function normalizeImage(file: File): Promise<Blob> {
  const bytes = await readFileBytes(file);
  const inputBlob = new Blob([bytes], { type: file.type || "image/jpeg" });
  if (!inputBlob.size) throw new Error("File gambar kosong.");
  const decoded = await decodeBlob(inputBlob);
  try {
    if (decoded.width * decoded.height > 40_000_000) throw new Error("Resolusi gambar terlalu besar. Gunakan gambar maksimal 40 megapiksel.");
    const canvas = document.createElement("canvas");
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat menyiapkan gambar.");
    context.drawImage(decoded.source, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Konversi PNG gagal.")), "image/png"));
    if (!png.size) throw new Error("Hasil konversi gambar kosong.");
    return png;
  } finally {
    decoded.cleanup();
  }
}

async function createSegmentationPreview(original: Blob, maxSide: number): Promise<Blob> {
  const decoded = await decodeBlob(original);
  try {
    const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat menyiapkan pratinjau AI.");
    context.drawImage(decoded.source, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Pembuatan pratinjau AI gagal.")), "image/png")
    );
  } finally {
    decoded.cleanup();
  }
}

function describeUnknownError(error: unknown, depth = 0): string {
  if (depth > 3) return "Detail error tidak tersedia";
  if (error instanceof Error) {
    const parts = [error.name, error.message];
    const coded = error as Error & { code?: unknown; cause?: unknown };
    if (coded.code !== undefined) parts.push("code=" + String(coded.code));
    if (coded.cause !== undefined) parts.push("cause=" + describeUnknownError(coded.cause, depth + 1));
    return parts.filter(Boolean).join(" | ");
  }
  if (typeof error === "string" || typeof error === "number") return String(error);
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    const parts = ["name", "message", "code", "status", "type"].flatMap(key => value[key] === undefined ? [] : [key + "=" + String(value[key])]);
    if (value.cause !== undefined) parts.push("cause=" + describeUnknownError(value.cause, depth + 1));
    return parts.length ? parts.join(" | ") : JSON.stringify(error);
  }
  return String(error);
}

async function composeOriginalWithMask(original: Blob, mask: Blob): Promise<Blob> {
  const [sourceImage, maskImage] = await Promise.all([decodeBlob(original), decodeBlob(mask)]);
  try {
    const width = sourceImage.width, height = sourceImage.height;
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = width; maskCanvas.height = height;
    const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
    if (!maskContext) throw new Error("Browser tidak dapat membaca mask AI.");
    maskContext.drawImage(maskImage.source, 0, 0, width, height);
    const maskPixels = maskContext.getImageData(0, 0, width, height);
    const foregroundMask = maskContext.createImageData(width, height);
    // segmentForeground's alpha is the inverse of foreground opacity.
    for (let i = 0; i < maskPixels.data.length; i += 4) {
      foregroundMask.data[i] = 255;
      foregroundMask.data[i + 1] = 255;
      foregroundMask.data[i + 2] = 255;
      foregroundMask.data[i + 3] = 255 - maskPixels.data[i + 3];
    }
    maskContext.putImageData(foregroundMask, 0, 0);
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat menyiapkan hasil PNG.");
    context.drawImage(sourceImage.source, 0, 0);
    context.globalCompositeOperation = "destination-in";
    context.drawImage(maskCanvas, 0, 0);
    context.globalCompositeOperation = "source-over";
    const result = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Ekspor PNG transparan gagal.")), "image/png")
    );
    if (!result.size) throw new Error("Hasil PNG kosong.");
    return result;
  } finally {
    sourceImage.cleanup(); maskImage.cleanup();
  }
}

export async function removeImageBackground(file: File): Promise<Blob> {
  const extensionLooksLikeImage = /\.(png|jpe?g|webp|bmp|avif|gif|heic|heif)$/i.test(file.name);
  if (!file.type.startsWith("image/") && !extensionLooksLikeImage) throw new Error("Pilih file gambar JPG, PNG, atau WebP yang valid.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 25 MB.");
  if (!file.size) throw new Error("File gambar kosong.");
  const original = await normalizeImage(file);
  const baseConfig = {
    device: "cpu" as const,
    debug: true,
    progress: (key: string, current: number, total: number) => console.info("[Qualified Zone] AI:", key, current, "/", total),
    output: { format: "image/png" as const, quality: 1 },
  };
  try {
    // Run segmentation on a bounded preview to avoid Android RAM exhaustion.
    const preview = await createSegmentationPreview(original, 1280);
    const mask = await segmentForeground(preview, { ...baseConfig, model: "isnet_quint8" });
    if (!(mask instanceof Blob) || !mask.size) throw new Error("Model AI tidak menghasilkan mask.");
    return await composeOriginalWithMask(original, mask);
  } catch (error) {
    const detail = describeUnknownError(error);
    console.error("[Qualified Zone] Background removal failed:", error);
    if (/network|fetch|load|wasm|model|failed to fetch/i.test(detail)) throw new Error("Model AI gagal dimuat. Periksa koneksi internet. " + detail);
    throw new Error("Penghapusan background gagal: " + detail);
  }
}
