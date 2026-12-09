import React, { useEffect, useState } from "react";

type Props = {
  source: File;
  result: Blob;
  onDownload: (blob: Blob) => void;
};

export default function BackgroundEditor({ source, result, onDownload }: Props) {
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    const url = URL.createObjectURL(result);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  const filename = `${source.name.replace(/\\.[^.]+$/, "") || "gambar"}-tanpa-background.png`;

  return (
    <section style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid var(--border)" }}>
      <div style={{ marginBottom: 12 }}>
        <strong style={{ fontSize: 14 }}>Hasil gambar</strong>
        <span style={{ display: "block", marginTop: 4, fontSize: 11, color: "var(--muted-foreground)" }}>PNG dengan background transparan</span>
      </div>
      <div style={{ overflow: "hidden", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "#e5e7eb", backgroundImage: "linear-gradient(45deg,#d1d5db 25%,transparent 25%),linear-gradient(-45deg,#d1d5db 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d1d5db 75%),linear-gradient(-45deg,transparent 75%,#d1d5db 75%)", backgroundSize: "20px 20px", backgroundPosition: "0 0,0 10px,10px -10px,-10px 0" }}>
        {previewUrl && <img src={previewUrl} alt="Hasil hapus background" style={{ display: "block", width: "100%", height: "auto", maxHeight: 560, objectFit: "contain" }} />}
      </div>
      <button type="button" onClick={() => onDownload(result)} disabled={!previewUrl} style={{ width: "100%", minHeight: 46, marginTop: 12, border: 0, borderRadius: 9, background: "var(--primary)", color: "white", fontWeight: 700, opacity: previewUrl ? 1 : .5 }}>Unduh PNG</button>
    </section>
  );
}
