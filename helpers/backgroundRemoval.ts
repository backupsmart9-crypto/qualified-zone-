import { removeBackground } from "@imgly/background-removal";

/**
 * Normalizes browser-readable images to PNG before AI processing.
 */
async function normalizeImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (error) {
    console.error("[Qualified Zone] Image decode failed:", error);
    throw new Error("Gambar tidak dapat dibaca oleh browser. Coba simpan ulang sebagai JPG atau PNG, lalu unggah kembali.");
  }

  try {
    if (bitmap.width * bitmap.height > 40_000_000) {
      throw new Error("Resolusi gambar terlalu besar. Gunakan gambar dengan ukuran maksimal 40 megapiksel.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat menyiapkan gambar. Coba gunakan browser lain.");
    context.drawImage(bitmap, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Gambar gagal dikonversi ke PNG.")), "image/png");
    });
    return new File([png], file.name.replace(/\.[^.]+$/, "") + ".png", { type: "image/png", lastModified: Date.now() });
  } finally {
    bitmap.close();
  }
}

function describeUnknownError(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    const message = value.message ?? value.error ?? value.reason;
    if (typeof message === "string") return message;
    try { return JSON.stringify(error); } catch { /* use fallback */ }
  }
  return String(error);
}

/**
 * Removes the background locally in the browser and returns a transparent PNG.
 */
export async function removeImageBackground(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Pilih file gambar yang valid.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 25 MB.");

  const normalizedFile = await normalizeImage(file);
  try {
    const result = await removeBackground(normalizedFile, {
      model: "isnet",
      debug: true,
      progress: (key, current, total) => {
        console.info("[Qualified Zone] Background model:", key, current, "/", total);
      },
      output: { format: "image/png", quality: 1 },
    });
    if (!(result instanceof Blob) || result.size === 0) throw new Error("Model tidak menghasilkan gambar. Silakan coba lagi.");
    return result;
  } catch (error) {
    const detail = describeUnknownError(error);
    console.error("[Qualified Zone] Background removal failed:", error);
    if (/network|fetch|load|wasm|model|failed to fetch/i.test(detail)) {
      throw new Error("Model AI gagal dimuat. Periksa koneksi internet dan coba lagi. Detail: " + detail);
    }
    if (/decode|decoder|source image/i.test(detail)) {
      throw new Error("Model gagal membaca gambar setelah konversi. Coba gunakan JPG atau PNG lain. Detail: " + detail);
    }
    throw new Error("Penghapusan background gagal: " + detail);
  }
}
