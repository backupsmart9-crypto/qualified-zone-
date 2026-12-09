import React, { useEffect, useRef, useState } from "react";

type Props = {
  source: File;
  result: Blob;
  onDownload: (blob: Blob) => void;
};

type Mode = "erase" | "restore";

export default function BackgroundEditor({ source, result, onDownload }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const [mode, setMode] = useState<Mode>("erase");
  const [brush, setBrush] = useState(34);
  const [ready, setReady] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");

  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);

  useEffect(() => {
    let cancelled = false;
    const sourceUrl = URL.createObjectURL(source);
    const resultUrl = URL.createObjectURL(result);
    const original = new Image();
    const cutout = new Image();
    original.onload = () => {
      cutout.onload = () => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d", { willReadFrequently: true });
        if (!canvas || !ctx) { setError("Editor tidak dapat dibuka di browser ini."); return; }
        canvas.width = cutout.naturalWidth;
        canvas.height = cutout.naturalHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(cutout, 0, 0, canvas.width, canvas.height);
        sourceRef.current = original;
        historyRef.current = [];
        setUndoCount(0);
        setReady(true);
      };
      cutout.onerror = () => setError("Hasil PNG tidak dapat dibuka untuk diedit.");
      cutout.src = resultUrl;
    };
    original.onerror = () => setError("Foto asli tidak dapat dibuka untuk fitur pemulihan.");
    original.src = sourceUrl;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(sourceUrl);
      URL.revokeObjectURL(resultUrl);
    };
  }, [source, result]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
  };

  const beginStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ready) return;
    event.preventDefault();
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 12) historyRef.current.shift();
    setUndoCount(historyRef.current.length);
    drawingRef.current = true;
    lastPointRef.current = pointFromEvent(event);
    canvas.setPointerCapture(event.pointerId);
    paintTo(lastPointRef.current, lastPointRef.current);
  };

  const paintTo = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !sourceRef.current) return;
    const scale = canvas.width / Math.max(1, canvas.getBoundingClientRect().width);
    const width = brush * scale;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    if (mode === "erase") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.stroke();
    } else {
      const mask = document.createElement("canvas");
      mask.width = canvas.width;
      mask.height = canvas.height;
      const maskCtx = mask.getContext("2d")!;
      maskCtx.lineCap = "round";
      maskCtx.lineJoin = "round";
      maskCtx.lineWidth = width;
      maskCtx.strokeStyle = "#fff";
      maskCtx.beginPath();
      maskCtx.moveTo(from.x, from.y);
      maskCtx.lineTo(to.x, to.y);
      maskCtx.stroke();

      const restored = document.createElement("canvas");
      restored.width = canvas.width;
      restored.height = canvas.height;
      const restoredCtx = restored.getContext("2d")!;
      restoredCtx.drawImage(sourceRef.current, 0, 0, canvas.width, canvas.height);
      restoredCtx.globalCompositeOperation = "destination-in";
      restoredCtx.drawImage(mask, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(restored, 0, 0);
    }
    ctx.restore();
  };

  const moveStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    event.preventDefault();
    const next = pointFromEvent(event);
    paintTo(lastPointRef.current, next);
    lastPointRef.current = next;
  };

  const endStroke = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const undo = () => {
    const canvas = canvasRef.current;
    const previous = historyRef.current.pop();
    if (!canvas || !previous) return;
    canvas.getContext("2d")!.putImageData(previous, 0, 0);
    setUndoCount(historyRef.current.length);
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError("");
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    canvas.toBlob(blob => {
      if (!blob || !blob.size) {
        setError("Gagal menyiapkan PNG. Coba tekan unduh sekali lagi.");
        return;
      }
      // On Android Chrome, starting a download from the asynchronous toBlob
      // callback can lose the user gesture. Expose a real anchor for a second tap.
      setDownloadUrl(URL.createObjectURL(blob));
    }, "image/png");
  };

  return (
    <section style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <strong style={{ fontSize: 14 }}>Sempurnakan hasil</strong>
        <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>PNG transparan</span>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button type="button" onClick={() => setMode("erase")} aria-pressed={mode === "erase"} style={{ flex: 1, minHeight: 40, borderRadius: 9, border: "1px solid var(--border)", background: mode === "erase" ? "var(--primary)" : "var(--surface)", color: mode === "erase" ? "white" : "var(--foreground)", fontWeight: 650 }}>Hapus</button>
        <button type="button" onClick={() => setMode("restore")} aria-pressed={mode === "restore"} style={{ flex: 1, minHeight: 40, borderRadius: 9, border: "1px solid var(--border)", background: mode === "restore" ? "var(--primary)" : "var(--surface)", color: mode === "restore" ? "white" : "var(--foreground)", fontWeight: 650 }}>Pulihkan</button>
        <button type="button" onClick={undo} disabled={!undoCount} style={{ minWidth: 74, borderRadius: 9, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--foreground)", opacity: undoCount ? 1 : .45 }}>Urungkan</button>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, fontSize: 12 }}>
        Ukuran kuas
        <input aria-label="Ukuran kuas" type="range" min="8" max="100" value={brush} onChange={e => setBrush(Number(e.target.value))} style={{ flex: 1, accentColor: "var(--primary)" }} />
        <b style={{ minWidth: 28, textAlign: "right" }}>{brush}px</b>
      </label>
      <div style={{ overflow: "hidden", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "#e5e7eb", backgroundImage: "linear-gradient(45deg,#d1d5db 25%,transparent 25%),linear-gradient(-45deg,#d1d5db 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d1d5db 75%),linear-gradient(-45deg,transparent 75%,#d1d5db 75%)", backgroundSize: "20px 20px", backgroundPosition: "0 0,0 10px,10px -10px,-10px 0" }}>
        <canvas ref={canvasRef} onPointerDown={beginStroke} onPointerMove={moveStroke} onPointerUp={endStroke} onPointerCancel={endStroke} onPointerLeave={endStroke} style={{ display: "block", width: "100%", height: "auto", maxHeight: 560, objectFit: "contain", touchAction: "none", cursor: mode === "erase" ? "crosshair" : "cell" }} />
      </div>
      <p style={{ margin: "9px 0 0", color: "var(--muted-foreground)", fontSize: 11, lineHeight: 1.6 }}>Sapukan kuas pada bagian yang masih tertinggal untuk menghapusnya. Pilih Pulihkan untuk mengembalikan bagian dari foto asli.</p>
      {error && <p role="alert" style={{ color: "var(--error)", fontSize: 12 }}>{error}</p>}
      <button type="button" onClick={download} disabled={!ready} style={{ width: "100%", minHeight: 46, marginTop: 12, border: 0, borderRadius: 9, background: "var(--primary)", color: "white", fontWeight: 700, opacity: ready ? 1 : .5 }}>Siapkan PNG untuk diunduh</button>
      {downloadUrl && <a href={downloadUrl} download={`${source.name.split(".").slice(0, -1).join(".") || "gambar"}-tanpa-background.png`} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 46, marginTop: 9, borderRadius: 9, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--foreground)", fontWeight: 700, textDecoration: "none" }}>Ketuk di sini untuk unduh PNG</a>}
    </section>
  );
}
