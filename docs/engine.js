const MONTHS_ID = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const PRESET_TEMPLATES = {
  id: {
    formal: {
      label: "Formal & Rapi (Korporat / Umum)",
      subject: "Lamaran Pekerjaan - {{posisi}} - {{nama_pelamar}}",
      email_body:
        "Yth. Tim HRD {{nama_pt}},\n\n" +
        "Saya {{nama_pelamar}} bermaksud mengajukan lamaran untuk posisi {{posisi}} di {{nama_pt}} " +
        "sesuai informasi lowongan yang saya peroleh melalui {{sumber_info}}.\n\n" +
        "Saya memiliki latar belakang {{pendidikan}} dengan pengalaman dan keahlian utama di bidang {{keahlian_utama}}. " +
        "Saya terbiasa bekerja rapi, bertanggung jawab terhadap target, serta siap beradaptasi dengan alur kerja tim di {{nama_pt}}.\n\n" +
        "Sebagai bahan pertimbangan, saya lampirkan berkas lamaran lengkap beserta CV dan dokumen pendukung. " +
        "Saya siap mengikuti tahap wawancara untuk membahas kontribusi yang dapat saya berikan.\n\n" +
        "Terima kasih atas waktu dan perhatian Bapak/Ibu.\n\n" +
        "Hormat saya,\n{{nama_pelamar}}\n{{telepon_pelamar}} | {{email_pelamar}}",
      letter_body:
        "{{domisili}}, {{tanggal}}\n\nKepada Yth.\nHRD {{nama_pt}}\nDi Tempat\n\nDengan hormat,\n\n" +
        "Saya {{nama_pelamar}} ({{pendidikan}}, domisili {{domisili}}) bermaksud mengajukan lamaran pekerjaan untuk posisi {{posisi}} di {{nama_pt}} berdasarkan informasi dari {{sumber_info}}.\n\n" +
        "Dengan bekal keahlian di bidang {{keahlian_utama}}, saya yakin dapat memberikan kontribusi nyata dan menjaga kualitas kerja di perusahaan.\n\n" +
        "Sebagai bahan pertimbangan, bersama surat ini saya sertakan CV dan dokumen pendukung lainnya. Saya siap menghadiri sesi wawancara sesuai jadwal dari {{nama_pt}}.\n\n" +
        "Hormat saya,\n\n{{nama_pelamar}}\n{{telepon_pelamar}} | {{email_pelamar}}",
    },
    ringkas: {
      label: "Ringkas & Langsung (Startup / Operasional)",
      subject: "Lamaran {{posisi}} - {{nama_pelamar}}",
      email_body:
        "Halo Tim Rekrutmen {{nama_pt}},\n\n" +
        "Saya {{nama_pelamar}}, melamar untuk posisi {{posisi}} di {{nama_pt}} yang saya lihat melalui {{sumber_info}}.\n\n" +
        "Ringkasan profil saya:\n- Latar belakang: {{pendidikan}}\n- Keahlian utama: {{keahlian_utama}}\n- Domisili: {{domisili}}\n\n" +
        "CV dan berkas pendukung sudah saya lampirkan. Jika profil saya sesuai kebutuhan tim, saya siap berdiskusi melalui wawancara kapan saja.\n\n" +
        "Terima kasih,\n{{nama_pelamar}}\n{{telepon_pelamar}} | {{email_pelamar}}",
      letter_body: "",
    },
    fresh_grad: {
      label: "Fresh Graduate / Siap Berkembang",
      subject: "Lamaran Pekerjaan {{posisi}} - {{nama_pelamar}}",
      email_body:
        "Yth. Tim HRD {{nama_pt}},\n\n" +
        "Perkenalkan saya {{nama_pelamar}}, lulusan {{pendidikan}}. Melalui {{sumber_info}}, saya mengetahui {{nama_pt}} sedang membuka kesempatan untuk posisi {{posisi}} dan saya tertarik untuk bergabung.\n\n" +
        "Selama masa studi dan praktik, saya mengasah kemampuan di bidang {{keahlian_utama}}. Saya cepat beradaptasi dengan sistem kerja baru, teliti, dan siap belajar langsung dari tim di {{nama_pt}}.\n\n" +
        "Saya lampirkan CV, ijazah, transkrip nilai, dan dokumen pendukung lainnya. Saya siap mengikuti wawancara sesuai jadwal yang ditentukan.\n\n" +
        "Hormat saya,\n{{nama_pelamar}}\n{{telepon_pelamar}} | {{email_pelamar}}",
      letter_body: "",
    },
  },
  en: {
    formal: {
      label: "Professional Standard (English)",
      subject: "Application for {{posisi}} - {{nama_pelamar}}",
      email_body:
        "Dear Hiring Team at {{nama_pt}},\n\n" +
        "I am writing to apply for the {{posisi}} position at {{nama_pt}}, as listed on {{sumber_info}}.\n\n" +
        "With a background in {{pendidikan}} and hands-on strengths in {{keahlian_utama}}, I am confident I can contribute immediately to your team's daily operations and goals.\n\n" +
        "I have attached my resume and supporting documents for your review. I welcome the opportunity to discuss how my skills fit {{nama_pt}} in an interview.\n\n" +
        "Sincerely,\n{{nama_pelamar}}\n{{telepon_pelamar}} | {{email_pelamar}}",
      letter_body: "",
    },
  },
};

export const HRD_RECOMMENDATIONS = [
  {
    title: "1. Satu PDF Gabungan vs Banyak Lampiran Terpisah",
    detail: "HRD paling cepat meninjau 1 file PDF gabungan dengan urutan: Surat Lamaran -> CV -> Portofolio/Sertifikat relevan -> Ijazah & Transkrip. Jika perusahaan mewajibkan file terpisah, bungkus dalam 1 arsip ZIP bernomor urut.",
  },
  {
    title: "2. Subjek Email yang Langsung Terbaca",
    detail: "Gunakan format 'Lamaran Pekerjaan - [Posisi] - [Nama Lengkap]'. Hindari subjek kosong atau hanya 'Lamaran Kerja' karena sering terlewat saat HRD menyaring inbox.",
  },
  {
    title: "3. Ukuran Berkas Ideal di Gmail & WhatsApp",
    detail: "Usahakan total lampiran di bawah 2 MB sampai 5 MB agar cepat dibuka di laptop maupun ponsel rekruter tanpa teks pecah.",
  },
  {
    title: "4. Penamaan File Profesional",
    detail: "Hindari nama file seperti 'CV_baru_revisi2.pdf'. Gunakan pola 'Berkas_NamaLengkap_Posisi_NamaPT.pdf' agar mudah dicari kembali oleh HRD.",
  },
];

export function formatIndonesianDate(dt = new Date()) {
  return `${dt.getDate()} ${MONTHS_ID[dt.getMonth() + 1]} ${dt.getFullYear()}`;
}

export function sanitizePart(val) {
  return (val || "").trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "Umum";
}

// IndexedDB vault for storing user's PDF/image/DOCX files privately on their own device.
const DB_NAME = "lamarkerja_vault_db";
const STORE_NAME = "files";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllVaultFiles() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVaultFile(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVaultFile(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export function loadLocalState() {
  const fallback = {
    profile: { nama_pelamar: "", email_pelamar: "", telepon_pelamar: "", domisili: "", pendidikan: "", keahlian_utama: "" },
    custom_templates: {},
    history: [],
  };
  try {
    const raw = localStorage.getItem("lamarkerja_state_v1");
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveLocalState(state) {
  localStorage.setItem("lamarkerja_state_v1", JSON.stringify(state));
}

export function analyzeApplicationBody(text, companyName = "", position = "", lang = "id") {
  const cleaned = (text || "").trim();
  const words = cleaned ? cleaned.split(/\s+/) : [];
  const wordCount = words.length;
  const lower = cleaned.toLowerCase();

  const unresolved = cleaned.match(/\{\{[^}]+\}\}|\[[A-Za-z0-9_ ]{2,30}\]/g) || [];
  const hasGreeting = lang === "id"
    ? /\b(?:yth\.?|yang terhormat|halo|selamat\s+(?:pagi|siang|sore))\b/i.test(cleaned)
    : /\b(?:dear|hello|hi)\b/i.test(cleaned);
  const hasCompany = Boolean(companyName.trim()) && lower.includes(companyName.trim().toLowerCase());
  const hasPosition = Boolean(position.trim()) && lower.includes(position.trim().toLowerCase());
  const targetSpecific = hasCompany && hasPosition;

  const hasValue = /\b\d+(?:[.,]\d+)?\s*(?:%|tahun|bulan|orang|proyek|unit|klien|hari|jam|years?|months?|projects?)\b/i.test(cleaned) ||
    ["pengalaman", "mengelola", "menguasai", "menyelesaikan", "bertanggung jawab", "experience", "managed", "built", "led", "skilled"].some((k) => lower.includes(k));
  const hasClosing = lang === "id"
    ? /\b(?:wawancara|interview|diskusi|terima kasih|hormat saya)\b/i.test(cleaned)
    : /\b(?:interview|discuss|thank you|sincerely|regards)\b/i.test(cleaned);
  const hasContact = /(?:\+?62|08)\d{7,13}|\b\d{10,14}\b/.test(cleaned) || /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(cleaned);

  const checklist = [
    { label: lang === "id" ? "Salam pembuka profesional" : "Professional greeting", passed: hasGreeting },
    { label: lang === "id" ? "Nama PT & posisi disebut spesifik" : "Specific company & role named", passed: targetSpecific },
    { label: lang === "id" ? "Nilai jual / pengalaman relevan" : "Relevant value or experience", passed: hasValue },
    { label: lang === "id" ? "Penutup & ajakan wawancara" : "Clear closing & interview CTA", passed: hasClosing },
    { label: lang === "id" ? "Kontak aktif tercantum" : "Active contact info included", passed: hasContact },
  ];

  let score = checklist.reduce((acc, c) => acc + (c.passed ? 15 : 0), 0);
  if (wordCount >= 90 && wordCount <= 250) score += 15;
  else if ((wordCount >= 55 && wordCount < 90) || (wordCount > 250 && wordCount <= 340)) score += 8;
  else if (wordCount > 0) score += 3;
  if (!unresolved.length && wordCount > 0) score += 10;

  const suggestions = [];
  if (unresolved.length) suggestions.push(`Masih ada placeholder belum terisi: ${unresolved.slice(0, 3).join(", ")}.`);
  if (!hasGreeting) suggestions.push("Tambahkan salam pembuka yang jelas di baris awal, misalnya 'Yth. Tim HRD ...'.");
  if (!targetSpecific) suggestions.push("Sebutkan Nama PT dan Posisi secara langsung di paragraf pembuka.");
  if (!hasValue) suggestions.push("Tambahkan minimal 1 pengalaman nyata, keahlian utama, atau angka pencapaian.");
  if (!hasContact) suggestions.push("Cantumkan nomor WhatsApp aktif atau email di bagian penutup.");
  if (wordCount > 0 && wordCount < 60) suggestions.push(`Isi terlalu singkat (${wordCount} kata). Idealnya 90-220 kata.`);
  if (wordCount > 280) suggestions.push(`Isi cukup panjang (${wordCount} kata). Padatkan agar mudah dibaca HRD dalam 15 detik.`);

  const cliches = lang === "id"
    ? [
        [/besar harapan saya/i, "Hindari frasa pasif 'besar harapan saya'; ganti dengan ajakan wawancara yang tegas."],
        [/pekerja keras/i, "Klaim 'pekerja keras' terlalu umum; ganti dengan contoh tanggung jawab nyata."],
      ]
    : [[/\bhardworking\b/i, "Replace generic 'hardworking' with a concrete achievement."]];

  cliches.forEach(([re, tip]) => {
    if (re.test(cleaned)) {
      score -= 4;
      suggestions.push(tip);
    }
  });

  score = Math.max(0, Math.min(100, score));
  let tier = "Kosong";
  if (wordCount > 0) {
    if (score >= 85 && !unresolved.length) tier = lang === "id" ? "Sangat Layak Dilirik" : "Strong";
    else if (score >= 65 && !unresolved.length) tier = lang === "id" ? "Cukup Baik" : "Good";
    else if (score >= 40) tier = lang === "id" ? "Perlu Perbaikan" : "Needs Work";
    else tier = lang === "id" ? "Belum Siap" : "Not Ready";
  }

  return { score, tier, word_count: wordCount, checklist, suggestions: suggestions.slice(0, 5) };
}

function normalizeCompany(name) {
  return (name || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

export async function extractTextFromVaultFile(fileRecord) {
  const name = (fileRecord.original_name || "").toLowerCase();
  if (name.endsWith(".docx") && window.JSZip) {
    const zip = await window.JSZip.loadAsync(fileRecord.data);
    const docXml = await zip.file("word/document.xml")?.async("string");
    if (!docXml) return "";
    return docXml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  }
  if (name.endsWith(".pdf") && window.pdfjsLib) {
    const pdf = await window.pdfjsLib.getDocument({ data: fileRecord.data.slice(0) }).promise;
    let out = "";
    for (let i = 1; i <= Math.min(pdf.numPages, 4); i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      out += tc.items.map((x) => x.str).join(" ") + "\n";
    }
    return out;
  }
  return "";
}

export async function checkTargetMismatch(companyName, hrdEmail, emailBody, selectedFiles, masterDocxId) {
  const targetNorm = normalizeCompany(companyName);
  if (!targetNorm) return { ok: true, warnings: [] };
  const targetCore = targetNorm.replace(/^(?:pt|cv)\s+/, "").trim();
  const warnings = [];

  if (hrdEmail && hrdEmail.includes("@")) {
    const domain = hrdEmail.split("@")[1].toLowerCase().split(".")[0];
    const generic = new Set(["gmail", "yahoo", "ymail", "outlook", "hotmail", "icloud", "proton"]);
    if (domain && !generic.has(domain) && domain.length >= 4 && !targetCore.replace(/\s+/g, "").includes(domain)) {
      warnings.push(`Domain email HRD (@${domain}) terlihat berbeda dengan Nama PT '${companyName}'.`);
    }
  }

  const scan = (label, text, requireTarget = false) => {
    if (!text || !text.trim()) return;
    const normText = normalizeCompany(text);
    const matches = text.match(/\b(?:PT|CV)\.?\s+[A-Z][A-Za-z0-9&.,' -]{2,45}/g) || [];
    for (const m of matches) {
      const mCore = normalizeCompany(m).replace(/^(?:pt|cv)\s+/, "").trim();
      if (mCore && targetCore && mCore !== targetCore && !mCore.includes(targetCore) && !targetCore.includes(mCore)) {
        warnings.push(`Salah PT di ${label}: ditemukan '${m.trim()}', padahal tujuanmu '${companyName}'.`);
        break;
      }
    }
    if (requireTarget && targetCore && !normText.includes(targetCore)) {
      warnings.push(`File ${label} tidak menyebut '${companyName}'. Kemungkinan lupa mengganti surat lamaran.`);
    }
  };

  scan("Body Email", emailBody, false);

  for (const f of selectedFiles) {
    if (f.id === masterDocxId) continue;
    const isLetter = f.category === "surat_master" || /surat|lamar|cover/i.test(f.original_name);
    try {
      const content = await extractTextFromVaultFile(f);
      scan(f.original_name, content, isLetter);
    } catch {
      // Ignore unreadable binary streams.
    }
  }
  return { ok: warnings.length === 0, warnings: warnings.slice(0, 5) };
}

function escapeXml(str) {
  return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function customizeDocxArrayBuffer(arrayBuffer, replacements) {
  const zip = await window.JSZip.loadAsync(arrayBuffer);
  const xmlPaths = Object.keys(zip.files).filter((p) => /^word\/(document|header\d*|footer\d*)\.xml$/i.test(p));
  for (const path of xmlPaths) {
    let xml = await zip.file(path).async("string");
    for (const [src, dst] of Object.entries(replacements)) {
      if (src && dst) {
        xml = xml.split(escapeXml(src)).join(escapeXml(dst));
      }
    }
    zip.file(path, xml);
  }
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export async function generateLetterPdfBytes(letterText) {
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = 16;
  const marginX = 56;
  const marginY = 56;
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const maxWidth = pageWidth - marginX * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - marginY;

  const safe = (letterText || "").replace(/[\u2014\u2013]/g, "-").replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, " ");
  for (const rawLine of safe.split("\n")) {
    if (!rawLine.trim()) {
      y -= lineHeight * 0.7;
      if (y < marginY) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - marginY;
      }
      continue;
    }
    const words = rawLine.split(/\s+/);
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, fontSize) > maxWidth && line) {
        page.drawText(line, { x: marginX, y, size: fontSize, font, color: rgb(0.11, 0.1, 0.09) });
        y -= lineHeight;
        if (y < marginY) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          y = pageHeight - marginY;
        }
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      page.drawText(line, { x: marginX, y, size: fontSize, font, color: rgb(0.11, 0.1, 0.09) });
      y -= lineHeight;
      if (y < marginY) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - marginY;
      }
    }
  }
  return pdfDoc.save();
}

async function compressImageToJpegBytes(arrayBuffer, mimeType, maxDim, quality) {
  const blob = new Blob([arrayBuffer], { type: mimeType || "image/jpeg" });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    let { width, height } = img;
    if (Math.max(width, height) > maxDim) {
      const scale = maxDim / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const outBlob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    return new Uint8Array(await outBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function buildMergedPdfClient(items, compression = "balanced") {
  const { PDFDocument } = window.PDFLib;
  const merged = await PDFDocument.create();
  const maxDim = compression === "none" ? 2000 : compression === "balanced" ? 1400 : 1050;
  const quality = compression === "none" ? 0.92 : compression === "balanced" ? 0.8 : 0.68;

  for (const item of items) {
    if (item.kind === "pdf_bytes") {
      const part = await PDFDocument.load(item.bytes);
      const pages = await merged.copyPages(part, part.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    } else if (item.kind === "image_bytes") {
      const jpgBytes = await compressImageToJpegBytes(item.bytes, item.mime, maxDim, quality);
      const embedded = await merged.embedJpg(jpgBytes);
      const page = merged.addPage([595.28, 841.89]);
      const margin = 24;
      const availW = 595.28 - margin * 2;
      const availH = 841.89 - margin * 2;
      const scale = Math.min(availW / embedded.width, availH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      page.drawImage(embedded, {
        x: (595.28 - drawW) / 2,
        y: (841.89 - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }
  return merged.save({ useObjectStreams: true });
}

export async function buildZipClient(namedFiles) {
  const zip = new window.JSZip();
  for (const [name, data] of namedFiles) {
    zip.file(name, data);
  }
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 9 } });
}
