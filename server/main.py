from __future__ import annotations

import os
from dotenv import load_dotenv, find_dotenv

from readpdfReciets import fetch_unseen_pdf_attachments, mark_as_seen
from extractFromPdf import parse_pdf_from_bytes
from firebase_client import get_db, push_receipt

def main() -> None:
    """
    Main function to fetch unseen PDF attachments from email,
    parse them, and push the extracted data to Firestore.
    """
    load_dotenv(find_dotenv())
    
    username = os.getenv("FIREBASE_USERNAME", "").strip()
    if not username:
        raise RuntimeError("FIREBASE_USERNAME is required in your .env")
    
    # Connect to the database
    db = get_db()
    
    # Fetch unseen PDF attachments
    attachments = fetch_unseen_pdf_attachments()
    
    if not attachments:
        print("No new PDF attachments found.")
        return
    
    for attachment in attachments:
        print(f"Processing attachment: {attachment.filename}")
        info = parse_pdf_from_bytes(attachment.content, attachment.filename)
        
        # Push the receipt data to Firestore
        push_receipt(
            db,
            username=os.getenv("FIREBASE_USERNAME"),
            supplier=info.get("supplier"),
            bill_date=info.get("bill_date"),
            amount_due=info.get("amount_due")
        )
        
        # Mark the email as seen
        mark_as_seen([attachment.uid])

if __name__ == "__main__":
    main()