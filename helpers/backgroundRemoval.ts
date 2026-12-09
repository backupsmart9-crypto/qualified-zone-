import { removeBackground } from "@imgly/background-removal";

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("FileReader tidak menghasilkan data URL."));
    reader.onerror = () => reject(reader.error || new Error("Browser gagal membaca byte file."));
    reader.onabort = () => reject(new Error("Pembacaan file dibatalkan."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => image.naturalWidth && image.naturalHeight
      ? resolve(image)
      : reject(new Error("Gambar terbaca tetapi dimensinya kosong."));
    image.onerror = () => reject(new Error("Decoder gambar browser menolak data gambar."));
    image.src = src;
  });
}

async function decodeImage(file: File): Promise<DecodedImage> {
  const errors: string[] = [];
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width && bitmap.height) {
        return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
      }
      bitmap.close();
      errors.push("createImageBitmap menghasilkan dimensi kosong");
    } catch (error) {
      errors.push("createImageBitmap: " + (error instanceof Error ? error.message : String(error)));
    }
  }

  // Android browsers can fail to decode a blob URL for files selected from
  // document providers. Reading the bytes into a data URL is a separate path.
  try {
    const dataUrl = await readAsDataUrl(file);
    const image = await loadImage(dataUrl);
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, cleanup: () => undefined };
  } catch (error) {
    errors.push("FileReader/data URL: " + (error instanceof Error ? error.message : String(error)));
  }

  // Last fallback: make a fresh Blob from the file's bytes and decode it.
  try {
    const bytes = await file.arrayBuffer();
    if (!bytes.byteLength) throw new Error("File tidak berisi byte.");
    const freshBlob = new Blob([bytes], { type: file.type || "image/jpeg" });
    const bitmap = await createImageBitmap(freshBlob);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
  } catch (error) {
    errors.push("Blob baru: " + (error instanceof Error ? error.message : String(error)));
  }

  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = Array.from(bytes).map(value => value.toString(16).padStart(2, "0")).join(" ");
  console.error("[Qualified Zone] All image decoders failed", {
    name: file.name, type: file.type, size: file.size, signature, errors
  });
  throw new Error("Browser tidak dapat mendekode isi file ini. Format terdeteksi: " +
    (file.type || "tidak diketahui") + ". Detail: " + errors.join(" / "));
}

async function normalizeImage(file: File): Promise<File> {
  const decoded = await decodeImage(file);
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
