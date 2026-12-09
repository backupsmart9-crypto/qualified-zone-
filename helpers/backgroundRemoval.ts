import { removeBackground } from "@imgly/background-removal";

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

/**
 * Decode with ImageBitmap first, then fall back to HTMLImageElement.
 * Some mobile browsers/WebViews handle local JPEG files differently.
 */
async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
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
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("File terbaca tetapi tidak memiliki dimensi gambar yang valid.");
    }
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

/** Convert supported browser images to a consistent PNG file for AI processing. */
async function normalizeImage(file: File): Promise<File> {
  let decoded: DecodedImage;
  try {
    decoded = await decodeImage(file);
  } catch (error) {
    console.error("[Qualified Zone] Both image decoders failed:", error, {
      name: file.name,
      type: file.type,
      size: file.size,
    });
    throw new Error(
      "Browser gagal membaca isi file gambar. File bernama JPG belum tentu berisi data JPEG yang valid. Coba unggah ulang file asli, bukan screenshot atau file yang diubah namanya."
    );
  }

  try {
    if (decoded.width * decoded.height > 40_000_000) {
      throw new Error("Resolusi gambar terlalu besar. Gunakan gambar dengan ukuran maksimal 40 megapiksel.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat menyiapkan gambar. Coba gunakan browser lain.");
    context.drawImage(decoded.source, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        blob => blob ? resolve(blob) : reject(new Error("Gambar gagal dikonversi ke PNG oleh browser.")),
        "image/png"
      );
    });
    if (png.size === 0) throw new Error("Hasil konversi gambar kosong.");
    return new File([png], file.name.replace(/\.[^.]+$/, "") + ".png", {
      type: "image/png",
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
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

/** Removes the background locally in the browser and returns a transparent PNG. */
export async function removeImageBackground(file: File): Promise<Blob> {
  const extensionLooksLikeImage = /\.(png|jpe?g|webp|bmp|avif|gif|heic|heif)$/i.test(file.name);
  if (!file.type.startsWith("image/") && !extensionLooksLikeImage) {
    throw new Error("Pilih file gambar JPG, PNG, atau WebP yang valid.");
  }
  if (file.size > 25 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 25 MB.");
  if (file.size === 0) throw new Error("File gambar kosong. Pilih file lain.");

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
    if (!(result instanceof Blob) || result.size === 0) {
      throw new Error("Model tidak menghasilkan gambar. Silakan coba lagi.");
    }
    return result;
  } catch (error) {
    const detail = describeUnknownError(error);
    console.error("[Qualified Zone] Background removal failed:", error);
    if (/network|fetch|load|wasm|model|failed to fetch/i.test(detail)) {
      throw new Error("Model AI gagal dimuat. Periksa koneksi internet dan coba lagi. Detail: " + detail);
    }
    if (/decode|decoder|source image/i.test(detail)) {
      throw new Error("Model AI gagal membaca hasil konversi gambar. Detail: " + detail);
    }
    throw new Error("Penghapusan background gagal: " + detail);
  }
}
