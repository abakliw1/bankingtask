from __future__ import annotations
import os
import pathlib
import firebase_admin
from firebase_admin import credentials, firestore

def get_db():
    """
    Initializes and returns the Firestore database instance.
    """
    sa_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if not sa_path or not pathlib.Path(sa_path).exists():
        raise RuntimeError(
            "Google Application Credentials not set or file does not exist."
        )
    if not firebase_admin._apps:
        cred = credentials.Certificate(sa_path)
        firebase_admin.initialize_app(cred)
    return firestore.client()

def push_receipt(db, *, username: str, supplier: str | None, bill_date: str | None, amount_due: float | None):
    """
    Pushes a receipt entry to the Firestore database.
    """
    doc = {
        "username": username,
        "supplier": supplier,
        "bill_date": bill_date,          # keep as string; normalize upstream if you prefer ISO
        "amount_due": amount_due,
        "created_at": firestore.SERVER_TIMESTAMP
    }

    print(f"Pushing receipt: {doc}")
    return db.collection("receipts").add(doc)