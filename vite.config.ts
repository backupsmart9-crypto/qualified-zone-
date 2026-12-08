import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("pdfjs-dist")) return "pdf-renderer";
          if (id.includes("pdf-lib")) return "pdf-document";
          if (id.includes("jszip")) return "zip-tools";
          if (id.includes("qrcode") || id.includes("jsbarcode")) return "code-generators";
        },
      },
    },
  },
});