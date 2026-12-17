import io
import shutil
import subprocess
import zipfile
from pathlib import Path

import pymupdf as fitz
from docx import Document
from docx.shared import Pt
from fpdf import FPDF
from PIL import Image

WINRAR_PATHS = [
    Path(r"C:\Program Files\WinRAR\Rar.exe"),
    Path(r"C:\Program Files (x86)\WinRAR\Rar.exe"),
]


def find_winrar_exe() -> Path | None:
    for candidate in WINRAR_PATHS:
        if candidate.exists():
            return candidate
    return None


def _normalize_text_for_fpdf(text: str) -> str:
    replacements = {
        "\u2014": "-",
        "\u2013": "-",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2022": "-",
        "\u00a0": " ",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return text.encode("latin-1", errors="replace").decode("latin-1")


def generate_letter_pdf_bytes(letter_text: str) -> bytes:
    """Render cover letter text as a clean A4 PDF with sharp vector typography."""
    pdf = FPDF(format="A4", unit="mm")
    pdf.set_margins(22, 20, 22)
    pdf.set_auto_page_break(auto=True, margin=20)
    pdf.add_page()
    pdf.set_font("Helvetica", size=11)

    safe_text = _normalize_text_for_fpdf(letter_text or "")
    for para in safe_text.split("\n"):
        if not para.strip():
            pdf.ln(5)
        else:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 6, para)
    return bytes(pdf.output())


def generate_letter_docx_bytes(letter_text: str) -> bytes:
    """Render cover letter text as an editable Word (.docx) document."""
    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)

    for para in (letter_text or "").split("\n"):
        p = doc.add_paragraph(para)
        p.paragraph_format.space_after = Pt(4)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _replace_in_paragraph(paragraph, replacements: dict[str, str]) -> None:
    """Replace target strings while preserving run formatting whenever possible."""
    full_text = paragraph.text
    updated = full_text
    for src, dst in replacements.items():
        if src and src in updated:
            updated = updated.replace(src, dst)
    if updated == full_text:
        return
    if paragraph.runs:
        paragraph.runs[0].text = updated
        for run in paragraph.runs[1:]:
            run.text = ""
    else:
        paragraph.text = updated


def customize_docx_bytes(template_path: Path, replacements: dict[str, str]) -> bytes:
    """Clone a master .docx file and replace variables/old company names across body and tables."""
    doc = Document(template_path)
    for p in doc.paragraphs:
        _replace_in_paragraph(p, replacements)
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    _replace_in_paragraph(p, replacements)
    for section in doc.sections:
        for p in section.header.paragraphs:
            _replace_in_paragraph(p, replacements)
        for p in section.footer.paragraphs:
            _replace_in_paragraph(p, replacements)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def convert_docx_bytes_to_pdf_bytes(docx_bytes: bytes, work_dir: Path) -> bytes:
    """Convert .docx to PDF via installed Microsoft Word COM, preserving exact formatting."""
    work_dir.mkdir(parents=True, exist_ok=True)
    tmp_docx = work_dir / "temp_letter.docx"
    tmp_pdf = work_dir / "temp_letter.pdf"
    try:
        tmp_docx.write_bytes(docx_bytes)
        ps_script = (
            "$word = New-Object -ComObject Word.Application; "
            "$word.Visible = $false; "
            f"$doc = $word.Documents.Open('{str(tmp_docx)}', $false, $true); "
            f"$doc.ExportAsFixedFormat('{str(tmp_pdf)}', 17); "
            "$doc.Close($false); "
            "$word.Quit()"
        )
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if proc.returncode == 0 and tmp_pdf.exists():
            return tmp_pdf.read_bytes()
    except Exception:
        pass
    finally:
        if tmp_docx.exists():
            tmp_docx.unlink(missing_ok=True)
        if tmp_pdf.exists():
            tmp_pdf.unlink(missing_ok=True)

    # Fallback: extract paragraphs and render via FPDF if Word COM is unavailable.
    doc = Document(io.BytesIO(docx_bytes))
    text = "\n".join(p.text for p in doc.paragraphs)
    return generate_letter_pdf_bytes(text)


def _image_to_pdf_bytes(image_path: Path, max_dim: int = 1650, jpeg_quality: int = 85) -> bytes:
    with Image.open(image_path) as img:
        rgb = img.convert("RGB")
        if max(rgb.size) > max_dim:
            rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        img_buf = io.BytesIO()
        rgb.save(img_buf, format="JPEG", quality=jpeg_quality, optimize=True)
        img_buf.seek(0)

    doc = fitz.open()
    rect = fitz.paper_rect("a4")
    page = doc.new_page(width=rect.width, height=rect.height)
    margin = 24
    target_rect = fitz.Rect(margin, margin, rect.width - margin, rect.height - margin)
    page.insert_image(target_rect, stream=img_buf.getvalue(), keep_proportion=True)
    data = doc.tobytes(deflate=True, garbage=3)
    doc.close()
    return data


def _downsample_pdf_images(doc: fitz.Document, max_dim: int, jpeg_quality: int) -> None:
    """Shrink oversized embedded raster images while leaving vector text untouched."""
    seen_xrefs: set[int] = set()
    for page in doc:
        for img_info in page.get_images(full=True):
            xref = img_info[0]
            if xref in seen_xrefs:
                continue
            seen_xrefs.add(xref)
            try:
                base = doc.extract_image(xref)
                raw = base.get("image")
                if not raw:
                    continue
                with Image.open(io.BytesIO(raw)) as im:
                    if max(im.size) <= max_dim and base.get("ext") == "jpeg":
                        continue
                    rgb = im.convert("RGB")
                    if max(rgb.size) > max_dim:
                        rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
                    out = io.BytesIO()
                    rgb.save(out, format="JPEG", quality=jpeg_quality, optimize=True)
                    compressed_bytes = out.getvalue()
                if len(compressed_bytes) < len(raw):
                    page.replace_image(xref, stream=compressed_bytes)
            except Exception:
                continue


def build_merged_pdf(
    items: list[dict],
    compression: str = "balanced",
) -> bytes:
    """Merge cover letter and selected vault files into a single PDF."""
    merged = fitz.open()

    img_max_dim = 1800 if compression == "none" else (1400 if compression == "balanced" else 1050)
    img_quality = 90 if compression == "none" else (82 if compression == "balanced" else 72)

    for item in items:
        kind = item["kind"]
        if kind == "letter_bytes":
            part = fitz.open(stream=item["bytes"], filetype="pdf")
            merged.insert_pdf(part)
            part.close()
        elif kind == "file":
            path: Path = item["path"]
            suffix = path.suffix.lower()
            if suffix == ".pdf":
                part = fitz.open(path)
                merged.insert_pdf(part)
                part.close()
            elif suffix in {".png", ".jpg", ".jpeg", ".webp"}:
                pdf_bytes = _image_to_pdf_bytes(path, max_dim=img_max_dim, jpeg_quality=img_quality)
                part = fitz.open(stream=pdf_bytes, filetype="pdf")
                merged.insert_pdf(part)
                part.close()

    if compression == "balanced":
        _downsample_pdf_images(merged, max_dim=1450, jpeg_quality=82)
    elif compression == "compact":
        _downsample_pdf_images(merged, max_dim=1050, jpeg_quality=72)

    out_bytes = merged.tobytes(
        garbage=4 if compression != "none" else 1,
        deflate=True,
        clean=compression != "none",
    )
    merged.close()
    return out_bytes


def build_zip_archive(named_files: list[tuple[str, bytes]]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for arcname, content in named_files:
            zf.writestr(arcname, content)
    return buf.getvalue()


def build_rar_archive(named_files: list[tuple[str, bytes]], work_dir: Path) -> bytes:
    rar_exe = find_winrar_exe()
    if not rar_exe:
        raise RuntimeError("WinRAR (Rar.exe) tidak ditemukan di komputer ini. Gunakan format ZIP atau PDF Gabungan.")

    staging = work_dir / "rar_staging"
    if staging.exists():
        shutil.rmtree(staging)
    staging.mkdir(parents=True, exist_ok=True)

    try:
        staged_paths: list[str] = []
        for arcname, content in named_files:
            target = staging / arcname
            target.write_bytes(content)
            staged_paths.append(str(target))

        out_rar = staging / "bundle.rar"
        cmd = [str(rar_exe), "a", "-ep1", "-idq", str(out_rar), *staged_paths]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if proc.returncode != 0 or not out_rar.exists():
            raise RuntimeError(f"Gagal membuat arsip RAR: {proc.stderr.strip() or proc.stdout.strip()}")
        return out_rar.read_bytes()
    finally:
        if staging.exists():
            shutil.rmtree(staging, ignore_errors=True)
