import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
VAULT_DIR = DATA_DIR / "vault"
OUTPUT_DIR = DATA_DIR / "output"
STATE_FILE = DATA_DIR / "state.json"

DEFAULT_STATE: dict[str, Any] = {
    "profile": {
        "nama_pelamar": "",
        "email_pelamar": "",
        "telepon_pelamar": "",
        "domisili": "",
        "pendidikan": "",
        "keahlian_utama": "",
    },
    "custom_templates": {},
    "vault_files": [],
    "history": [],
}


def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    VAULT_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def load_state() -> dict[str, Any]:
    ensure_dirs()
    if not STATE_FILE.exists():
        save_state(DEFAULT_STATE)
        return json.loads(json.dumps(DEFAULT_STATE))
    try:
        data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        for key, default_val in DEFAULT_STATE.items():
            if key not in data:
                data[key] = json.loads(json.dumps(default_val))
        return data
    except Exception:
        return json.loads(json.dumps(DEFAULT_STATE))


def save_state(state: dict[str, Any]) -> None:
    ensure_dirs()
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def add_vault_file(original_name: str, stored_name: str, category: str, size_bytes: int) -> dict[str, Any]:
    state = load_state()
    entry = {
        "id": uuid.uuid4().hex[:10],
        "original_name": original_name,
        "stored_name": stored_name,
        "category": category,
        "size_bytes": size_bytes,
        "uploaded_at": datetime.now().isoformat(timespec="seconds"),
    }
    state["vault_files"].append(entry)
    save_state(state)
    return entry


def remove_vault_file(file_id: str) -> bool:
    state = load_state()
    target = next((f for f in state["vault_files"] if f["id"] == file_id), None)
    if not target:
        return False
    file_path = VAULT_DIR / target["stored_name"]
    if file_path.exists():
        file_path.unlink()
    state["vault_files"] = [f for f in state["vault_files"] if f["id"] != file_id]
    save_state(state)
    return True


def add_history_entry(entry: dict[str, Any]) -> dict[str, Any]:
    state = load_state()
    record = {
        "id": uuid.uuid4().hex[:10],
        "company_name": entry.get("company_name", ""),
        "hrd_email": entry.get("hrd_email", ""),
        "position": entry.get("position", ""),
        "output_filename": entry.get("output_filename", ""),
        "package_format": entry.get("package_format", "pdf"),
        "score": entry.get("score", 0),
        "status": entry.get("status", "Siap Kirim"),
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }
    state["history"].insert(0, record)
    save_state(state)
    return record
