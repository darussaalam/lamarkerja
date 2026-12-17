import io
import smtplib
import uuid
from email.message import EmailMessage
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from core.analyzer import analyze_application_body, check_target_mismatch
from core.packager import (
    build_merged_pdf,
    build_rar_archive,
    build_zip_archive,
    convert_docx_bytes_to_pdf_bytes,
    customize_docx_bytes,
    find_winrar_exe,
    generate_letter_docx_bytes,
    generate_letter_pdf_bytes,
)
from core.storage import (
    BASE_DIR,
    OUTPUT_DIR,
    VAULT_DIR,
    add_history_entry,
    add_vault_file,
    ensure_dirs,
    load_state,
    remove_vault_file,
    save_state,
)
from core.templates import (
    HRD_RECOMMENDATIONS,
    PRESET_TEMPLATES,
    format_indonesian_date,
    render_variables,
    sanitize_filename_part,
)

STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="LamarKerja Local Studio")
ensure_dirs()


class AnalyzeRequest(BaseModel):
    text: str
    company_name: str = ""
    position: str = ""
    lang: str = "id"


class ProfilePayload(BaseModel):
    nama_pelamar: str = ""
    email_pelamar: str = ""
    telepon_pelamar: str = ""
    domisili: str = ""
    pendidikan: str = ""
    keahlian_utama: str = ""


class CustomTemplatePayload(BaseModel):
    id: str
    label: str
    lang: str = "id"
    subject: str
    email_body: str
    letter_body: str


class PackageRequest(BaseModel):
    company_name: str = ""
    hrd_email: str = ""
    position: str = ""
    subject: str = ""
    email_body: str = ""
    letter_body: str = ""
    include_letter: bool = True
    master_docx_id: str = ""
    old_company_in_docx: str = ""
    old_position_in_docx: str = ""
    letter_format_in_zip: str = "pdf"
    selected_file_ids: list[str] = []
    package_format: str = "pdf"
    compression: str = "balanced"
    custom_output_name: str = ""
    record_history: bool = True


class MismatchRequest(BaseModel):
    company_name: str = ""
    hrd_email: str = ""
    email_body: str = ""
    selected_file_ids: list[str] = []
    master_docx_id: str = ""


class SmtpSendRequest(BaseModel):
    gmail_address: str
    app_password: str
    hrd_email: str
    subject: str
    email_body: str
    package: PackageRequest


class HistoryStatusPayload(BaseModel):
    status: str


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/bootstrap")
def get_bootstrap() -> dict[str, Any]:
    state = load_state()
    return {
        "state": state,
        "presets": PRESET_TEMPLATES,
        "recommendations": HRD_RECOMMENDATIONS,
        "today_id": format_indonesian_date(),
        "capabilities": {
            "rar_available": find_winrar_exe() is not None,
        },
    }


@app.post("/api/analyze")
def api_analyze(payload: AnalyzeRequest) -> dict[str, Any]:
    return analyze_application_body(
        text=payload.text,
        company_name=payload.company_name,
        position=payload.position,
        lang=payload.lang,
    )


@app.post("/api/check-mismatch")
def api_check_mismatch(payload: MismatchRequest) -> dict[str, Any]:
    state = load_state()
    vault_map = {f["id"]: f for f in state["vault_files"]}
    files_to_scan: list[dict[str, Any]] = []
    # Skip scanning the master_docx_id when it is about to be auto-replaced by the tool.
    for fid in payload.selected_file_ids:
        if fid == payload.master_docx_id:
            continue
        meta = vault_map.get(fid)
        if meta:
            files_to_scan.append({
                "original_name": meta["original_name"],
                "category": meta.get("category", ""),
                "path": VAULT_DIR / meta["stored_name"],
            })
    return check_target_mismatch(
        company_name=payload.company_name,
        hrd_email=payload.hrd_email,
        email_body=payload.email_body,
        selected_files=files_to_scan,
    )


@app.post("/api/profile")
def api_save_profile(payload: ProfilePayload) -> dict[str, Any]:
    state = load_state()
    state["profile"] = payload.model_dump()
    save_state(state)
    return {"ok": True, "profile": state["profile"]}


@app.post("/api/templates/custom")
def api_save_custom_template(payload: CustomTemplatePayload) -> dict[str, Any]:
    state = load_state()
    tpl_id = sanitize_filename_part(payload.id).lower() or f"custom_{uuid.uuid4().hex[:6]}"
    state["custom_templates"][tpl_id] = {
        "label": payload.label.strip() or "Template Custom",
        "lang": payload.lang,
        "subject": payload.subject,
        "email_body": payload.email_body,
        "letter_body": payload.letter_body,
    }
    save_state(state)
    return {"ok": True, "id": tpl_id, "custom_templates": state["custom_templates"]}


@app.delete("/api/templates/custom/{tpl_id}")
def api_delete_custom_template(tpl_id: str) -> dict[str, Any]:
    state = load_state()
    if tpl_id in state["custom_templates"]:
        del state["custom_templates"][tpl_id]
        save_state(state)
    return {"ok": True, "custom_templates": state["custom_templates"]}


@app.post("/api/vault/upload")
async def api_upload_vault(
    file: UploadFile = File(...),
    category: str = Form("lainnya"),
) -> dict[str, Any]:
    suffix = Path(file.filename or "").suffix.lower()
    allowed = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".docx"}
    if suffix not in allowed:
        raise HTTPException(status_code=400, detail=f"Format {suffix} belum didukung. Gunakan PDF, PNG/JPG, atau DOCX.")

    ensure_dirs()
    stored_name = f"{uuid.uuid4().hex[:12]}{suffix}"
    target = VAULT_DIR / stored_name
    content = await file.read()
    target.write_bytes(content)

    entry = add_vault_file(
        original_name=file.filename or stored_name,
        stored_name=stored_name,
        category=category,
        size_bytes=len(content),
    )
    return {"ok": True, "file": entry}


@app.delete("/api/vault/{file_id}")
def api_delete_vault(file_id: str) -> dict[str, Any]:
    removed = remove_vault_file(file_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Berkas tidak ditemukan.")
    return {"ok": True}


def _assemble_package(req: PackageRequest) -> tuple[str, bytes, str]:
    state = load_state()
    profile = state["profile"]
    variables = {
        "nama_pt": req.company_name.strip(),
        "posisi": req.position.strip(),
        "nama_pelamar": profile.get("nama_pelamar", "").strip() or "Pelamar",
        "email_pelamar": profile.get("email_pelamar", "").strip(),
        "telepon_pelamar": profile.get("telepon_pelamar", "").strip(),
        "domisili": profile.get("domisili", "").strip(),
        "pendidikan": profile.get("pendidikan", "").strip(),
        "keahlian_utama": profile.get("keahlian_utama", "").strip(),
        "tanggal": format_indonesian_date(),
    }

    rendered_letter = render_variables(req.letter_body, variables)
    vault_map = {f["id"]: f for f in state["vault_files"]}

    # Build letter bytes either from an uploaded .docx master file or from the text editor.
    custom_docx_bytes: bytes | None = None
    if req.include_letter and req.master_docx_id:
        master_meta = vault_map.get(req.master_docx_id)
        if master_meta:
            master_path = VAULT_DIR / master_meta["stored_name"]
            if master_path.exists() and master_path.suffix.lower() == ".docx":
                replacements = {f"{{{{{k}}}}}": v for k, v in variables.items() if v}
                if req.old_company_in_docx.strip() and variables["nama_pt"]:
                    replacements[req.old_company_in_docx.strip()] = variables["nama_pt"]
                if req.old_position_in_docx.strip() and variables["posisi"]:
                    replacements[req.old_position_in_docx.strip()] = variables["posisi"]
                custom_docx_bytes = customize_docx_bytes(master_path, replacements)

    name_part = sanitize_filename_part(variables["nama_pelamar"])
    role_part = sanitize_filename_part(req.position)
    comp_part = sanitize_filename_part(req.company_name)
    base_name = sanitize_filename_part(req.custom_output_name) if req.custom_output_name.strip() else f"Berkas_{name_part}_{role_part}_{comp_part}"

    fmt = req.package_format.lower()
    if fmt == "pdf":
        items: list[dict[str, Any]] = []
        if req.include_letter:
            if custom_docx_bytes is not None:
                items.append({"kind": "letter_bytes", "bytes": convert_docx_bytes_to_pdf_bytes(custom_docx_bytes, OUTPUT_DIR)})
            elif rendered_letter.strip():
                items.append({"kind": "letter_bytes", "bytes": generate_letter_pdf_bytes(rendered_letter)})
        for fid in req.selected_file_ids:
            if fid == req.master_docx_id:
                continue
            meta = vault_map.get(fid)
            if not meta:
                continue
            fpath = VAULT_DIR / meta["stored_name"]
            if fpath.exists() and fpath.suffix.lower() in {".pdf", ".png", ".jpg", ".jpeg", ".webp"}:
                items.append({"kind": "file", "path": fpath})
        if not items:
            raise HTTPException(status_code=400, detail="Pilih minimal 1 berkas atau aktifkan Surat Lamaran untuk digabung ke PDF.")
        data = build_merged_pdf(items, compression=req.compression)
        return f"{base_name}.pdf", data, "application/pdf"

    # ZIP or RAR archive with numbered filenames so HRD sees files in order.
    named_files: list[tuple[str, bytes]] = []
    idx = 1
    if req.include_letter:
        if custom_docx_bytes is not None:
            if req.letter_format_in_zip == "pdf":
                named_files.append((f"0{idx}_Surat_Lamaran_{name_part}_{comp_part}.pdf", convert_docx_bytes_to_pdf_bytes(custom_docx_bytes, OUTPUT_DIR)))
            else:
                named_files.append((f"0{idx}_Surat_Lamaran_{name_part}_{comp_part}.docx", custom_docx_bytes))
            idx += 1
        elif rendered_letter.strip():
            if req.letter_format_in_zip == "docx":
                named_files.append((f"0{idx}_Surat_Lamaran_{name_part}_{comp_part}.docx", generate_letter_docx_bytes(rendered_letter)))
            else:
                named_files.append((f"0{idx}_Surat_Lamaran_{name_part}_{comp_part}.pdf", generate_letter_pdf_bytes(rendered_letter)))
            idx += 1

    for fid in req.selected_file_ids:
        if fid == req.master_docx_id:
            continue
        meta = vault_map.get(fid)
        if not meta:
            continue
        fpath = VAULT_DIR / meta["stored_name"]
        if not fpath.exists():
            continue
        prefix = f"{idx:02d}_"
        clean_orig = Path(meta["original_name"]).name
        named_files.append((f"{prefix}{clean_orig}", fpath.read_bytes()))
        idx += 1

    if not named_files:
        raise HTTPException(status_code=400, detail="Tidak ada berkas yang dipilih untuk dibungkus.")

    if fmt == "zip":
        return f"{base_name}.zip", build_zip_archive(named_files), "application/zip"
    if fmt == "rar":
        try:
            rar_bytes = build_rar_archive(named_files, OUTPUT_DIR)
        except RuntimeError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        return f"{base_name}.rar", rar_bytes, "application/vnd.rar"

    raise HTTPException(status_code=400, detail=f"Format paket tidak dikenal: {fmt}")


@app.post("/api/package/download")
def api_download_package(req: PackageRequest) -> Response:
    filename, data, media_type = _assemble_package(req)
    if req.record_history and req.company_name.strip():
        analysis = analyze_application_body(req.email_body, req.company_name, req.position)
        add_history_entry({
            "company_name": req.company_name,
            "hrd_email": req.hrd_email,
            "position": req.position,
            "output_filename": filename,
            "package_format": req.package_format,
            "score": analysis["score"],
            "status": "Berkas Diunduh",
        })
    headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
    return Response(content=data, media_type=media_type, headers=headers)


@app.post("/api/letter/download")
def api_download_letter(
    letter_body: str = Form(...),
    company_name: str = Form(""),
    position: str = Form(""),
    fmt: str = Form("pdf"),
) -> Response:
    state = load_state()
    name_part = sanitize_filename_part(state["profile"].get("nama_pelamar") or "Pelamar")
    comp_part = sanitize_filename_part(company_name)
    role_part = sanitize_filename_part(position)
    if fmt == "docx":
        data = generate_letter_docx_bytes(letter_body)
        filename = f"Surat_Lamaran_{name_part}_{role_part}_{comp_part}.docx"
        media = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    else:
        data = generate_letter_pdf_bytes(letter_body)
        filename = f"Surat_Lamaran_{name_part}_{role_part}_{comp_part}.pdf"
        media = "application/pdf"
    return Response(content=data, media_type=media, headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@app.post("/api/send-smtp")
def api_send_smtp(req: SmtpSendRequest) -> dict[str, Any]:
    """Send email with generated attachment directly via Gmail SMTP."""
    if not req.hrd_email.strip():
        raise HTTPException(status_code=400, detail="Email tujuan HRD wajib diisi.")
    filename, data, media_type = _assemble_package(req.package)

    msg = EmailMessage()
    msg["From"] = req.gmail_address.strip()
    msg["To"] = req.hrd_email.strip()
    msg["Subject"] = req.subject.strip() or "Lamaran Pekerjaan"
    msg.set_content(req.email_body)

    maintype, subtype = media_type.split("/", 1)
    msg.add_attachment(data, maintype=maintype, subtype=subtype, filename=filename)

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=25) as server:
            server.login(req.gmail_address.strip(), req.app_password.replace(" ", ""))
            server.send_message(msg)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Gagal kirim via Gmail SMTP: {exc}") from exc

    analysis = analyze_application_body(req.email_body, req.package.company_name, req.package.position)
    record = add_history_entry({
        "company_name": req.package.company_name,
        "hrd_email": req.hrd_email,
        "position": req.package.position,
        "output_filename": filename,
        "package_format": req.package.package_format,
        "score": analysis["score"],
        "status": "Terkirim via SMTP",
    })
    return {"ok": True, "history": record}


@app.post("/api/history")
def api_add_history(entry: dict[str, Any]) -> dict[str, Any]:
    record = add_history_entry(entry)
    return {"ok": True, "history": record}


@app.patch("/api/history/{item_id}")
def api_update_history_status(item_id: str, payload: HistoryStatusPayload) -> dict[str, Any]:
    state = load_state()
    for item in state["history"]:
        if item["id"] == item_id:
            item["status"] = payload.status
            save_state(state)
            return {"ok": True, "item": item}
    raise HTTPException(status_code=404, detail="Riwayat tidak ditemukan.")


@app.delete("/api/history/{item_id}")
def api_delete_history(item_id: str) -> dict[str, Any]:
    state = load_state()
    state["history"] = [h for h in state["history"] if h["id"] != item_id]
    save_state(state)
    return {"ok": True}


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
