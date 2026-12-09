import { removeBackground } from "@imgly/background-removal";

/**
 * Normalizes browser-readable images to PNG before AI processing.
 * This avoids decoder failures caused by image encodings/metadata that the
 * background-removal model cannot read directly.
 */
async function normalizeImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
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
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gambar gagal dikonversi. Silakan coba file lain."));
      }, "image/png");
    });

    return new File([png], file.name.replace(/\.[^.]+$/, "") + ".png", {
      type: "image/png",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

/**
 * Removes the subject's background locally in the browser and returns a transparent PNG.
 * The AI model is downloaded from the library's public asset CDN on first use and cached.
 */
export async function removeImageBackground(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Pilih file gambar yang valid.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 25 MB.");

  const normalizedFile = await normalizeImage(file);
  try {
    const result = await removeBackground(normalizedFile, {
      model: "isnet_quint8",
      output: { format: "image/png", quality: 1 },
    });
    if (!result || result.size === 0) throw new Error("Hasil gambar kosong. Coba gunakan foto lain.");
    return result;
  } catch (error) {
    if (error instanceof Error && /network|fetch|load|wasm|model/i.test(error.message)) {
      throw new Error("Model penghapus background gagal dimuat. Periksa koneksi internet, lalu coba lagi.");
    }
    if (error instanceof Error && /decode|decoder|source image/i.test(error.message)) {
      throw new Error("Gambar berhasil dibaca, tetapi model gagal memprosesnya. Coba unggah ulang atau gunakan JPG/PNG.");
    }
    throw error;
  }
}
