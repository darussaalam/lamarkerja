import re
from pathlib import Path
from typing import Any

import pymupdf as fitz
from docx import Document

PLACEHOLDER_PATTERN = re.compile(r"\{\{[^}]+\}\}|\[[A-Za-z0-9_ ]{2,30}\]")
NUMBER_OR_METRIC_PATTERN = re.compile(r"\b\d+(?:[.,]\d+)?\s*(?:%|tahun|bulan|orang|proyek|unit|klien|hari|jam|years?|months?|projects?)\b", re.IGNORECASE)
PHONE_PATTERN = re.compile(r"(?:\+?62|08)\d{7,13}|\b\d{10,14}\b")
EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")

CLICHE_PATTERNS = {
    "id": [
        (r"besar harapan saya", "Hindari frasa pasif 'besar harapan saya'; ganti dengan ajakan konkret seperti 'Saya siap mengikuti tahap wawancara untuk membahas kontribusi saya.'"),
        (r"pekerja keras", "Klaim 'pekerja keras' terlalu umum; ganti dengan contoh tanggung jawab atau hasil kerja nyata."),
        (r"mampu bekerja (?:secara )?individu maupun tim", "Frasa ini terlalu sering dipakai; sebutkan contoh kolaborasi tim atau tugas mandiri yang pernah ditangani."),
        (r"dengan segala hormat saya memohon", "Nada terlalu memohon; gunakan nada profesional yang setara, misalnya 'Saya mengajukan lamaran untuk posisi...'."),
    ],
    "en": [
        (r"\bhardworking\b", "Replace generic 'hardworking' with a specific deliverable or metric you owned."),
        (r"\bpassionate about\b", "Show interest through relevant work or projects instead of 'passionate about'."),
        (r"\bteam player\b", "Replace 'team player' with a concrete example of cross-team work."),
        (r"\bto whom it may concern\b", "Address the hiring team or company directly when possible."),
    ],
}

GREETING_PATTERNS = {
    "id": re.compile(r"\b(?:yth\.?|yang terhormat|halo|selamat\s+(?:pagi|siang|sore))\b", re.IGNORECASE),
    "en": re.compile(r"\b(?:dear|hello|hi)\b", re.IGNORECASE),
}

CLOSING_PATTERNS = {
    "id": re.compile(r"\b(?:wawancara|interview|diskusi|terima kasih|hormat saya)\b", re.IGNORECASE),
    "en": re.compile(r"\b(?:interview|discuss|thank you|sincerely|regards)\b", re.IGNORECASE),
}


def analyze_application_body(
    text: str,
    company_name: str = "",
    position: str = "",
    lang: str = "id",
) -> dict[str, Any]:
    """Score application body text for completeness, clarity, and recruiter readability."""
    cleaned = (text or "").strip()
    words = re.findall(r"\S+", cleaned)
    word_count = len(words)
    lower = cleaned.lower()

    unresolved = PLACEHOLDER_PATTERN.findall(cleaned)
    has_greeting = bool(GREETING_PATTERNS.get(lang, GREETING_PATTERNS["id"]).search(cleaned))

    has_company = bool(company_name.strip()) and company_name.strip().lower() in lower
    has_position = bool(position.strip()) and position.strip().lower() in lower
    target_specific = has_company and has_position

    has_value = bool(NUMBER_OR_METRIC_PATTERN.search(cleaned)) or any(
        kw in lower for kw in (
            "pengalaman", "mengelola", "menguasai", "menyelesaikan", "bertanggung jawab",
            "experience", "managed", "built", "led", "skilled", "proficient",
        )
    )
    has_closing = bool(CLOSING_PATTERNS.get(lang, CLOSING_PATTERNS["id"]).search(cleaned))
    has_contact = bool(PHONE_PATTERN.search(cleaned) or EMAIL_PATTERN.search(cleaned))

    checklist = [
        {"id": "greeting", "label": "Salam pembuka profesional" if lang == "id" else "Professional greeting", "passed": has_greeting},
        {"id": "target", "label": "Nama PT & posisi disebut spesifik" if lang == "id" else "Specific company & role named", "passed": target_specific},
        {"id": "value", "label": "Nilai jual / pengalaman relevan" if lang == "id" else "Relevant value or experience", "passed": has_value},
        {"id": "closing", "label": "Penutup & ajakan wawancara" if lang == "id" else "Clear closing & interview CTA", "passed": has_closing},
        {"id": "contact", "label": "Kontak aktif tercantum" if lang == "id" else "Active contact info included", "passed": has_contact},
    ]

    score = 0
    for item in checklist:
        if item["passed"]:
            score += 15

    # Length sweet spot for HRD scanning in email body: 90 to 250 words.
    if 90 <= word_count <= 250:
        score += 15
    elif 55 <= word_count < 90 or 250 < word_count <= 340:
        score += 8
    elif word_count > 0:
        score += 3

    if not unresolved and word_count > 0:
        score += 10

    suggestions: list[str] = []
    if unresolved:
        sample = ", ".join(unresolved[:3])
        suggestions.append(
            f"Masih ada placeholder yang belum terisi: {sample}."
            if lang == "id"
            else f"Unfilled placeholders remain: {sample}."
        )
    if not has_greeting:
        suggestions.append(
            "Tambahkan salam pembuka yang jelas di baris awal, misalnya 'Yth. Tim HRD ...'."
            if lang == "id"
            else "Add a clear greeting at the top, such as 'Dear Hiring Team,'."
        )
    if not has_company or not has_position:
        suggestions.append(
            "Sebutkan Nama PT dan Posisi secara langsung di paragraf pembuka agar tidak terkesan template massal."
            if lang == "id"
            else "Name the target company and role explicitly in the opening paragraph."
        )
    if not has_value:
        suggestions.append(
            "Tambahkan minimal 1 pengalaman nyata, alat/keahlian yang dikuasai, atau angka pencapaian."
            if lang == "id"
            else "Include at least one concrete skill, tool, or measurable achievement."
        )
    if not has_contact:
        suggestions.append(
            "Cantumkan nomor WhatsApp aktif atau email di bagian penutup agar HRD mudah menghubungi."
            if lang == "id"
            else "Include your phone number or email in the sign-off."
        )

    if word_count == 0:
        suggestions.append("Tulis atau pilih template isi lamaran terlebih dahulu." if lang == "id" else "Write or pick a template first.")
    elif word_count < 60:
        suggestions.append(
            f"Isi terlalu singkat ({word_count} kata). Rekruter butuh konteks singkat kenapa kamu cocok (ideal 90-220 kata)."
            if lang == "id"
            else f"Too brief ({word_count} words). Aim for 90-220 words so recruiters see your fit."
        )
    elif word_count > 280:
        suggestions.append(
            f"Isi cukup panjang ({word_count} kata). Padatkan agar bisa dibaca HRD dalam 15 detik."
            if lang == "id"
            else f"Quite long ({word_count} words). Trim it so a recruiter can scan it in 15 seconds."
        )

    cliche_hits = 0
    for pattern, tip in CLICHE_PATTERNS.get(lang, []):
        if re.search(pattern, cleaned, re.IGNORECASE):
            cliche_hits += 1
            suggestions.append(tip)

    score = max(0, min(100, score - cliche_hits * 4))

    if word_count == 0:
        tier = "Kosong" if lang == "id" else "Empty"
    elif score >= 85 and not unresolved:
        tier = "Sangat Layak Dilirik" if lang == "id" else "Strong"
    elif score >= 65 and not unresolved:
        tier = "Cukup Baik" if lang == "id" else "Good"
    elif score >= 40:
        tier = "Perlu Perbaikan" if lang == "id" else "Needs Work"
    else:
        tier = "Belum Siap" if lang == "id" else "Not Ready"

    return {
        "score": score,
        "tier": tier,
        "word_count": word_count,
        "unresolved_placeholders": unresolved,
        "checklist": checklist,
        "suggestions": suggestions[:5],
    }


COMPANY_MENTION_PATTERN = re.compile(r"\b(?:PT|CV)\.?\s+[A-Z][A-Za-z0-9&.,' -]{2,45}")


def extract_text_from_file(path: Path) -> str:
    """Extract plain text from a PDF or DOCX file for target mismatch checking."""
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        doc = fitz.open(path)
        try:
            return "\n".join(page.get_text("text") for page in doc)
        finally:
            doc.close()
    if suffix == ".docx":
        doc = Document(path)
        parts = [p.text for p in doc.paragraphs]
        for table in doc.tables:
            for row in table.rows:
                parts.extend(cell.text for cell in row.cells)
        return "\n".join(parts)
    return ""


def _normalize_company(name: str) -> str:
    cleaned = re.sub(r"[^a-z0-9 ]+", " ", (name or "").lower())
    return " ".join(cleaned.split())


def check_target_mismatch(
    company_name: str,
    hrd_email: str,
    email_body: str,
    selected_files: list[dict[str, Any]],
) -> dict[str, Any]:
    """Detect if selected files or body text reference a different company than the target."""
    target_norm = _normalize_company(company_name)
    warnings: list[str] = []

    if not target_norm:
        return {"ok": True, "warnings": []}

    target_core = re.sub(r"^(?:pt|cv)\s+", "", target_norm).strip()

    # Check email domain hint against target company if non-generic domain.
    if "@" in (hrd_email or ""):
        domain = hrd_email.split("@", 1)[1].lower().split(".")[0]
        generic_domains = {"gmail", "yahoo", "ymail", "outlook", "hotmail", "icloud", "proton"}
        if domain and domain not in generic_domains and len(domain) >= 4:
            if domain not in target_core.replace(" ", ""):
                warnings.append(
                    f"Domain email HRD (@{domain}) terlihat berbeda dengan Nama PT '{company_name}'. Pastikan email tujuan benar."
                )

    def scan_text(source_label: str, text: str, require_target: bool = False) -> None:
        if not text.strip():
            return
        norm_text = _normalize_company(text)
        mentions = COMPANY_MENTION_PATTERN.findall(text)
        for m in mentions:
            m_norm = _normalize_company(m)
            m_core = re.sub(r"^(?:pt|cv)\s+", "", m_norm).strip()
            if m_core and target_core and m_core != target_core and target_core not in m_core and m_core not in target_core:
                warnings.append(
                    f"Salah PT di {source_label}: ditemukan '{m.strip()}', padahal tujuanmu '{company_name}'."
                )
                break
        if require_target and target_core and target_core not in norm_text:
            warnings.append(
                f"File {source_label} tidak menyebut '{company_name}'. Kemungkinan kamu lupa mengganti file surat lamaran."
            )

    scan_text("Body Email", email_body, require_target=False)

    for fmeta in selected_files:
        path = fmeta.get("path")
        if not path or not Path(path).exists():
            continue
        orig = fmeta.get("original_name", Path(path).name)
        cat = fmeta.get("category", "")
        is_letter_file = cat == "surat_master" or any(k in orig.lower() for k in ("surat", "lamar", "cover"))
        if Path(path).suffix.lower() in {".pdf", ".docx"}:
            try:
                content = extract_text_from_file(Path(path))
                scan_text(orig, content, require_target=is_letter_file)
            except Exception:
                continue

    return {"ok": len(warnings) == 0, "warnings": warnings[:5]}

