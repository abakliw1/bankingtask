from __future__ import annotations
import os, pathlib, glob, json
import firebase_admin
from firebase_admin import credentials, firestore
from typing import Optional
import re, hashlib

_CACHED_DB = None  # simple module-level cache

def _iter_candidate_paths():
    """
    Yield likely credential file paths in priority order.
    """
    env_candidates = [
        os.getenv("GOOGLE_APPLICATION_CREDENTIALS"),
        os.getenv("FIREBASE_CREDENTIALS"),
        os.getenv("GAC"),
    ]
    for raw in env_candidates:
        if not raw:
            continue
        # as-provided
        yield raw
        p = pathlib.Path(raw)
        if not p.is_absolute():
            # relative to cwd
            yield str(pathlib.Path.cwd() / raw)
            # relative to this file's directory
            yield str(pathlib.Path(__file__).resolve().parent / raw)
            # relative to /app (common in Docker)
            yield f"/app/{raw.lstrip('./')}"

    # Common Docker/host mount locations
    for base in ("/app/secrets", "./secrets", "./server/secrets", "/run/secrets"):
        # prefer the conventional filename, then any .json
        for pat in ("firebase-credentials.json", "*.json"):
            for match in glob.glob(str(pathlib.Path(base) / pat)):
                yield match

def _credentials_from_inline_json():
    """
    Support passing the JSON content via env var to avoid filesystem issues.
    """
    inline = os.getenv("GOOGLE_APPLICATION_CREDENTIALS_CONTENT") or os.getenv(
        "GOOGLE_APPLICATION_CREDENTIALS_JSON"
    )
    if not inline or not inline.strip().startswith("{"):
        return None
    try:
        data = inline.strip()
        tmp = pathlib.Path("/tmp/firebase-sa.json")
        tmp.write_text(json.dumps(data))
        return credentials.Certificate(str(tmp))
    except Exception:
        return None

def _load_credentials():
    # 1) Inline JSON, if provided
    cred = _credentials_from_inline_json()
    if cred:
        return cred

    # 2) File-based env paths and common locations
    for path in _iter_candidate_paths():
        if not path:
            continue
        p = pathlib.Path(path).expanduser()
        if p.is_file():
            try:
                return credentials.Certificate(str(p))
            except Exception:
                # keep searching if this file isn't a valid SA json
                continue

    # 3) Application Default Credentials (GCP/GKE/Cloud Run, etc.)
    try:
        return credentials.ApplicationDefault()
    except Exception:
        return None

def get_db():
    """
    Initializes and returns the Firestore database instance.
    """
    global _CACHED_DB
    if _CACHED_DB is not None:
        return _CACHED_DB
    
    if not firebase_admin._apps:
        cred = _load_credentials()
        if not cred:
            tried = list(dict.fromkeys(_iter_candidate_paths()))  # de-dup, keep order
            msg_lines = [
                "Google Application Credentials not set or file does not exist.",
                "Searched (in order):",
                *(f"  - {p}" for p in tried[:25]),
            ]
            if len(tried) > 25:
                msg_lines.append("  - ... (truncated)")
            msg_lines.append(
                "Also tried inline JSON (GOOGLE_APPLICATION_CREDENTIALS_CONTENT) and Application Default Credentials."
            )
            raise RuntimeError("\n".join(msg_lines))
        firebase_admin.initialize_app(cred)
    _CACHED_DB = firestore.client()
    return _CACHED_DB

# ---- dedupe helpers ----
_NONWORD = re.compile(r"[^\w\s]+")
_WSP = re.compile(r"\s+")

def _norm_supplier(s: Optional[str]) -> str:
    if not s: return ""
    s = _NONWORD.sub("", s).strip()
    s = _WSP.sub(" ", s)
    return s.upper()

def _to_cents(amount: Optional[float]) -> int:
    if amount is None: return -1
    return int(round(abs(float(amount)) * 100))

def _make_doc_id(*, username: str, supplier: Optional[str], bill_date: Optional[str], amount_due: Optional[float]) -> str:
    """
    Deterministic ID so duplicates cannot be created. Same ID for CSV and PDF.
    """
    key = f"{username}|{bill_date or ''}|{_norm_supplier(supplier)}|{_to_cents(amount_due)}"
    return hashlib.sha1(key.encode("utf-8")).hexdigest()  # 40-char hex

def _prettify_supplier(s: Optional[str]) -> Optional[str]:
    if not s: return s
    t = s.strip()
    if not t:
        return t
    # Only prettify if it looks ALL CAPS (common from PDFs)
    if t.isupper():
        words = t.split()
        def fix(w:str) ->str:
            # keep common acronyms/short words uppercased
            if len(w) <= 3:
                return w
            return w.capitalize()
        t = " ".join(fix(w) for w in words)
    
    return t


def push_receipt(db, *, username: str, supplier: str | None, bill_date: str | None, amount_due: float | None, source: str | None = None):
    """
    Idempotent upsert into Firestore 'receipts'. No duplicates.
    """
    doc_id = _make_doc_id(username=username, supplier=supplier, bill_date=bill_date, amount_due=amount_due)
    ref = db.collection("receipts").document(doc_id)

    # Only set created_at on first write
    snap = ref.get()
    existing = snap.to_dict() if snap.exists else {}

    # compute final supplier value:
    #  - if doc exists and has a supplier, keep it (never overwrite)
    #  - else use prettified incoming supplier
    supplier_final = existing.get("supplier") or _prettify_supplier(supplier)

    payload = {
        "username": username,
        "supplier": supplier_final,
        "bill_date": bill_date,
        "amount_due": amount_due,
        "source": source or (snap.exists and snap.get("source")),
    }

    if not snap.exists:
        payload["created_at"] = firestore.SERVER_TIMESTAMP
    
    print(f"Upserting receipt {doc_id}: {payload}")
    ref.set(payload, merge=True)
    return ref