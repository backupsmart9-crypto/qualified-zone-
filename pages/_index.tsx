import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, FileImage, FileText, FileArchive, QrCode, ShieldCheck, Search, Sparkles, Menu, X, Layers, ScanLine, Palette, LockKeyhole, RotateCw, Crop, FileOutput, Combine, Scissors, ImagePlus, Zap } from "lucide-react";
import { Button } from "../components/Button";
import { ThemeModeSwitch } from "../components/ThemeModeSwitch";
import { useScrollReveal } from "../helpers/useScrollReveal";
import styles from "./_index.module.css";

type Tool = { name: string; description: string; category: string; icon: React.ElementType; slug?: string };

const tools: Tool[] = [
  { name: "Kompres Gambar", description: "Perkecil ukuran gambar dengan kualitas yang tetap terjaga.", category: "Gambar", icon: FileImage, slug: "compress-image" },
  { name: "Ubah Ukuran Gambar", description: "Atur dimensi gambar sesuai kebutuhan.", category: "Gambar", icon: Crop, slug: "resize-image" },
  { name: "Konversi Gambar", description: "Ubah format PNG, JPG, dan WebP.", category: "Gambar", icon: ImagePlus, slug: "convert-image" },
  { name: "Putar Gambar", description: "Putar atau balik gambar dengan cepat.", category: "Gambar", icon: RotateCw, slug: "rotate-image" },
  { name: "Potong Gambar", description: "Pangkas area gambar berdasarkan posisi dan ukuran.", category: "Gambar", icon: Crop, slug: "crop-image" },
  { name: "Gabungkan PDF", description: "Satukan beberapa dokumen PDF menjadi satu file.", category: "PDF", icon: Combine, slug: "merge-pdf" },
  { name: "Pisahkan PDF", description: "Ekstrak halaman atau rentang halaman tertentu.", category: "PDF", icon: Scissors, slug: "split-pdf" },
  { name: "Putar Halaman PDF", description: "Putar semua halaman PDF sesuai sudut pilihan.", category: "PDF", icon: RotateCw, slug: "rotate-pdf" },
  { name: "PDF ke Gambar", description: "Ekspor PDF satu halaman langsung sebagai PNG; beberapa halaman menjadi ZIP.", category: "PDF", icon: FileOutput, slug: "pdf-to-images" },
  { name: "Gambar ke PDF", description: "Susun beberapa gambar menjadi dokumen PDF.", category: "PDF", icon: FileText, slug: "images-to-pdf" },
  { name: "Simpan Ulang PDF", description: "Tulis ulang struktur PDF tanpa menjanjikan kompresi ukuran.", category: "PDF", icon: FileText, slug: "optimize-pdf" },
  { name: "Buat ZIP", description: "Kemas beberapa file ke dalam satu arsip ZIP.", category: "Arsip", icon: FileArchive, slug: "create-zip" },
  { name: "Ekstrak ZIP", description: "Ekstrak dan kemas kembali isi arsip ZIP dengan aman.", category: "Arsip", icon: Layers, slug: "extract-zip" },
  { name: "QR Code Generator", description: "Buat QR code dari tautan atau teks.", category: "Generator", icon: QrCode, slug: "qr-generator" },
  { name: "Barcode Generator", description: "Buat barcode CODE128, CODE39, EAN13, dan UPC.", category: "Generator", icon: ScanLine, slug: "barcode-generator" },
  { name: "Password Generator", description: "Buat kata sandi acak menggunakan generator aman.", category: "Utilitas", icon: LockKeyhole, slug: "password-generator" },
  { name: "Color Picker", description: "Pilih warna atau ambil palet dari gambar.", category: "Utilitas", icon: Palette, slug: "color-picker" },
];

const categories = ["Semua", "Gambar", "PDF", "Arsip", "Generator", "Utilitas"];

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const reveal = useScrollReveal();
  const filteredTools = useMemo(() => tools.filter((tool) => {
    const matchesCategory = category === "Semua" || tool.category === category;
    const haystack = `${tool.name} ${tool.description} ${tool.category}`.toLowerCase();
    return matchesCategory && haystack.includes(query.toLowerCase());
  }), [query, category]);

  return (
    <main className={styles.page}>
      <title>Qualified Zone — Online File Tools</title>
      <meta name="description" content="Free online tools to compress and convert images, manage PDF files, create ZIP archives, generate QR codes and barcodes. Fast, private, and easy to use." />
      <meta property="og:title" content="Qualified Zone — Online File Tools" />
      <meta property="og:description" content="Practical file tools in one place. Process files in your browser, without an account." />
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand} aria-label="Qualified Zone beranda">
            <span className={styles.brandMark}><Layers size={19} strokeWidth={2.5} /></span>
            <span>qualified<span className={styles.brandAccent}>zone</span><small>FILE TOOLS, MADE SIMPLE</small></span>
          </Link>
          <nav className={`${styles.nav} ${mobileMenuOpen ? styles.navOpen : ""}`} aria-label="Navigasi utama">
            <a href="#tools" onClick={() => setMobileMenuOpen(false)}>Semua tools</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>Cara kerja</a>
            <a href="#privacy" onClick={() => setMobileMenuOpen(false)}>Privasi</a>
          </nav>
          <div className={styles.headerActions}>
            <ThemeModeSwitch />
            <Button className={styles.headerCta} size="md" onClick={() => document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" })}>Jelajahi tools <ArrowRight size={15} /></Button>
            <button className={styles.menuButton} onClick={() => setMobileMenuOpen((v) => !v)} aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}>{mobileMenuOpen ? <X /> : <Menu />}</button>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroGrid} />
        <div className={styles.heroContent}>
          <div className={styles.eyebrow}><span className={styles.eyebrowDot} /> RUANG KERJA FILE DIGITAL</div>
          <h1>Urus file jadi<br /><em>lebih sederhana.</em></h1>
          <p className={styles.heroCopy}>Semua kebutuhan file dalam satu tempat. Praktis, cepat, dan dirancang untuk menjaga file tetap berada di perangkatmu.</p>
          <div className={styles.heroSearch}>
            <Search size={19} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("tools")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} placeholder="Cari tools, misalnya kompres PDF..." aria-label="Cari tools" />
            <Button size="md" onClick={() => document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" })}>Cari <ArrowRight size={15} /></Button>
          </div>
          <div className={styles.heroMeta}><span><ShieldCheck size={15} /> Privasi diutamakan</span><span><Zap size={15} /> Tanpa akun</span><span><Sparkles size={15} /> Tanpa instalasi</span></div>
        </div>
        <div className={styles.heroVisual} aria-hidden="true">
          <div className={styles.visualOrb} />
          <div className={styles.fileStack}>
            <div className={`${styles.fileTile} ${styles.fileTileBack}`}><FileImage size={25} /><span>image.png</span><small>2.4 MB</small></div>
            <div className={`${styles.fileTile} ${styles.fileTileMiddle}`}><FileText size={25} /><span>document.pdf</span><small>1.8 MB</small></div>
            <div className={`${styles.fileTile} ${styles.fileTileFront}`}><div className={styles.fileIcon}><FileArchive size={24} /></div><div><b>your-files.zip</b><small>File siap diproses</small></div><span className={styles.readyDot} /></div>
            <div className={styles.scanLine} />
          </div>
          <div className={styles.visualCaption}>01 <span>SELECT</span> / 02 <span>PROCESS</span> / 03 <span>DOWNLOAD</span></div>
        </div>
        <div className={styles.heroFoot}><span>TOOLS YANG KAMU BUTUHKAN</span><span>01 — 17</span></div>
      </section>

      <section className={styles.toolsSection} id="tools">
        <div className={styles.sectionHead} ref={reveal}>
          <div><div className={styles.sectionEyebrow}>THE TOOLKIT <span>— 01</span></div><h2>Temukan tools yang<br /><em>tepat untukmu.</em></h2></div>
          <p>Pilih alat sesuai kebutuhan. Mulai dari mengolah gambar, mengatur PDF, hingga utilitas harian.</p>
        </div>
        <div className={styles.filters}>
          <div className={styles.categoryTabs} role="group" aria-label="Filter kategori">
            {categories.map((item) => <button key={item} className={category === item ? styles.activeTab : ""} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          <span className={styles.resultCount}>{filteredTools.length.toString().padStart(2, "0")} TOOLS</span>
        </div>
        <div className={styles.toolGrid}>
          {filteredTools.map((tool, index) => {
            const Icon = tool.icon;
            return <article className={styles.toolCard} key={tool.name}>
              <div className={styles.toolCardTop}><span className={styles.toolIcon}><Icon size={20} strokeWidth={1.8} /></span><span className={styles.toolNumber}>{String(index + 1).padStart(2, "0")}</span></div>
              <div className={styles.toolCardBody}><span className={styles.toolCategory}>{tool.category}</span><h3>{tool.name}</h3><p>{tool.description}</p></div>
              <div className={styles.toolCardFoot}>{tool.slug ? <Link className={styles.toolLink} to={`/tools/${tool.slug}`}>BUKA TOOLS <ArrowUpRight size={15}/></Link> : <span className={styles.buildingTag}>SEGERA TERSEDIA</span>}<ArrowUpRight size={17} /></div>
            </article>;
          })}
          {filteredTools.length === 0 && <div className={styles.emptyState}><Search size={25} /><b>Tools tidak ditemukan</b><span>Coba kata kunci atau kategori lain.</span><Button variant="outline" onClick={() => { setQuery(""); setCategory("Semua"); }}>Reset pencarian</Button></div>}
        </div>
      </section>

      <section className={styles.processSection} id="how-it-works">
        <div className={styles.processIntro}><div className={styles.sectionEyebrow}>SIMPLE BY DESIGN <span>— 02</span></div><h2>Tiga langkah.<br /><em>Berhasil.</em></h2><p>Alur yang ringkas supaya kamu bisa fokus pada pekerjaan, bukan pada cara menggunakan tools.</p></div>
        <div className={styles.steps}>
          <div className={styles.step}><span className={styles.stepNo}>01</span><div className={styles.stepIcon}><FileOutput /></div><h3>Pilih tools</h3><p>Tentukan alat yang sesuai dengan pekerjaanmu.</p></div>
          <div className={styles.step}><span className={styles.stepNo}>02</span><div className={styles.stepIcon}><Sparkles /></div><h3>Proses file</h3><p>Atur opsi yang tersedia dan jalankan prosesnya.</p></div>
          <div className={styles.step}><span className={styles.stepNo}>03</span><div className={styles.stepIcon}><ArrowDownIcon /></div><h3>Unduh hasil</h3><p>Simpan file hasil proses langsung ke perangkat.</p></div>
        </div>
      </section>

      <section className={styles.privacySection} id="privacy">
        <div className={styles.privacyIcon}><ShieldCheck size={27} /></div>
        <div><div className={styles.sectionEyebrow}>YOUR FILES, YOUR CONTROL <span>— 03</span></div><h2>Privasi bukan<br /><em>fitur tambahan.</em></h2><p>Qualified Zone dirancang untuk memproses file langsung di browser jika memungkinkan. File tidak disimpan secara default. Setiap tools akan menjelaskan dengan jelas jika suatu proses membutuhkan layanan server.</p></div>
        <div className={styles.privacyStamp}>PRIVATE<br /><span>BY DESIGN</span></div>
      </section>

      <footer className={styles.footer}>
        <Link to="/" className={styles.brand}><span className={styles.brandMark}><Layers size={18} /></span><span>qualified<span className={styles.brandAccent}>zone</span><small>FILE TOOLS, MADE SIMPLE</small></span></Link>
        <span>© 2026 Qualified Zone. Dibuat untuk memudahkan pekerjaan file.</span>
        <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Kembali ke atas ↑</a>
      </footer>
    </main>
  );
}

function ArrowDownIcon() {
  return <ArrowRight style={{ transform: "rotate(90deg)" }} />;
}