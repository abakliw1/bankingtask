"""
Direct-to-Firestore PDF extractor
---------------------------------
Walk through every PDF in DOWNLOAD_DIR and extract:
  • supplier name
  • bill_date
  • amount_due
Then write each record straight to Firestore.
"""

from __future__ import annotations

import re
from io import BytesIO
from typing import Optional

import pdfplumber

# ---------------------- regexes ---------------------

DATE_PAT = re.compile(
    # BillDate:July15,2024   or  Bill Date : July 15, 2024
    r"(?:Bill|Invoice)\s*Date[:\s]*([A-Za-z]{3,9}\s*\d{1,2},\s*\d{4})",
    re.I,
)

AMOUNT_DUE_PAT = re.compile(
    r"Amount Due[:\s\$]*([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})", flags=re.I
)

PAYABLE_PAT = re.compile(r"make\s*checks?\s*payable\s*to", re.I)


# ------------------ supplier helpers ----------------

def prettify_supplier_for_display(name: str | None) -> str | None:
    if not name: return name
    t = name.strip()
    if t.isupper():
        parts = t.split()
        def fix(w: str) -> str:
            return w if len(w) <= 3 else w.capitalize()
        return " ".join(fix(w) for w in parts)
    return t

def _clean_candidate(line: str) -> str:
    """
    Trim a candidate supplier line down to the leading run of
    ALL-CAPS words, stopping at the first token that contains a
    lowercase letter or a digit.
    """
    tokens = []
    for tok in line.strip().split():
        if tok.isupper() and tok.isalpha():
            tokens.append(tok)
        else:
            break          # first lowercase/digit ends the supplier span
    return " ".join(tokens)

def extract_supplier(lines: list[str])-> str | None:
    """
    Extracts the supplier name from a list of lines.
    Returns the first non-empty line that is not in the header blacklist.
    """
    for idx, ln in enumerate(lines):
        compact = ln.lower().replace(" ", "")
        if PAYABLE_PAT.search(compact):
            for nxt in lines[idx + 1 :]:
                if nxt.strip():
                    name = _clean_candidate(nxt)
                    if name:
                        return name
    
    for ln in lines:
        name = _clean_candidate(ln)
        if 1 <= len(name) <= 40:      # guard against empty / ridiculously long
            return name
    return None

# ------------------ field extractors ----------------

def extract_bill_date(text: str) -> str | None:
    m = DATE_PAT.search(text)
    return m.group(1) if m else None

def extract_amount_due(text: str) -> float | None:
    m = AMOUNT_DUE_PAT.search(text.replace(",", ""))
    if m:
        return float(m.group(1))
    return None

# ------------------- parse ----------------

def parse_pdf_from_bytes(pdf_bytes: bytes, filename: str | None = None) -> dict[str, str | float | None]:
    """
    Extracts supplier name, date, and amount from a PDF file.
    Returns a dictionary with the extracted information.
    """
    with pdfplumber.open(BytesIO(pdf_bytes)) as pdf:
        page_text = pdf.pages[0].extract_text()
        lines = [ln.strip() for ln in page_text.splitlines() if ln.strip()]
    
    info = {
        "supplier": prettify_supplier_for_display(extract_supplier(lines)),
        "bill_date": extract_bill_date(page_text),
        "amount_due": extract_amount_due(page_text),
        "file": filename or "attachment.pdf",
    }

    return info
