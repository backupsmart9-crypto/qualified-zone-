import { removeBackground } from "@imgly/background-removal";

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
    } catch (error) {
      console.warn("[Qualified Zone] createImageBitmap failed; trying HTMLImageElement:", error);
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Browser tidak dapat mendekode isi file gambar."));
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("Dimensi gambar tidak valid.");
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, cleanup: () => URL.revokeObjectURL(objectUrl) };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function normalizeImage(file: File): Promise<File> {
  const decoded = await decodeImage(file).catch(error => {
    console.error("[Qualified Zone] Image decoding failed:", error, { name: file.name, type: file.type, size: file.size });
    throw new Error("Browser gagal membaca isi file gambar. Coba unggah ulang file asli.");
  });
  try {
    if (decoded.width * decoded.height > 40_000_000) {
      throw new Error("Resolusi gambar terlalu besar. Gunakan gambar maksimal 40 megapiksel.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat menyiapkan gambar.");
    context.drawImage(decoded.source, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Konversi PNG gagal.")), "image/png");
    });
    if (!png.size) throw new Error("Hasil konversi gambar kosong.");
    return new File([png], file.name.replace(/\.[^.]+$/, "") + ".png", { type: "image/png" });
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
    const parts = ["name", "message", "code", "status", "type"].flatMap(key =>
      value[key] === undefined ? [] : [key + "=" + String(value[key])]
    );
    if (value.cause !== undefined) parts.push("cause=" + describeUnknownError(value.cause, depth + 1));
    return parts.length ? parts.join(" | ") : JSON.stringify(error);
  }
  return String(error);
}

export async function removeImageBackground(file: File): Promise<Blob> {
  const extensionLooksLikeImage = /\.(png|jpe?g|webp|bmp|avif|gif|heic|heif)$/i.test(file.name);
  if (!file.type.startsWith("image/") && !extensionLooksLikeImage) throw new Error("Pilih file gambar JPG, PNG, atau WebP yang valid.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 25 MB.");
  if (!file.size) throw new Error("File gambar kosong.");
  const normalizedFile = await normalizeImage(file);
  try {
    const result = await removeBackground(normalizedFile, {
      model: "isnet_fp16",
      device: "cpu",
      debug: true,
      progress: (key, current, total) => console.info("[Qualified Zone] AI:", key, current, "/", total),
      output: { format: "image/png", quality: 1 },
    });
    if (!(result instanceof Blob) || !result.size) throw new Error("Model tidak menghasilkan gambar.");
    return result;
  } catch (error) {
    const detail = describeUnknownError(error);
    console.error("[Qualified Zone] Background removal failed:", error);
    if (/network|fetch|load|wasm|model|failed to fetch/i.test(detail)) {
      throw new Error("Model AI gagal dimuat. Periksa koneksi internet. " + detail);
    }
    throw new Error("Penghapusan background gagal: " + detail);
  }
}
