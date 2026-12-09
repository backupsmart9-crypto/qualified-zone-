import { removeBackground } from "@imgly/background-removal";

/**
 * Removes the subject's background locally in the browser and returns a transparent PNG.
 * The model is downloaded from the library's public asset CDN on first use and cached by the browser.
 */
export async function removeImageBackground(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Pilih file gambar yang valid.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 25 MB.");
  try {
    const result = await removeBackground(file, {
      model: "isnet_quint8",
      output: { format: "image/png", quality: 1 },
    });
    if (!result || result.size === 0) throw new Error("Hasil gambar kosong. Coba gunakan foto lain.");
    return result;
  } catch (error) {
    if (error instanceof Error && /network|fetch|load|wasm|model/i.test(error.message)) {
      throw new Error("Model penghapus background gagal dimuat. Periksa koneksi internet, lalu coba lagi.");
    }
    throw error;
  }
}
