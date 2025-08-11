"""
read_pdf_receipts.py
--------------------
Connects to an IMAP inbox, scans UNSEEN messages, and downloads any PDF
attachments (e.g., receipts) it finds.
"""

from __future__ import annotations
import imaplib
import os
import email
import pathlib
import ssl
from typing import List
from dataclasses import dataclass
from email.header import decode_header, make_header

from dotenv import load_dotenv, find_dotenv

load_dotenv(find_dotenv())

@dataclass
class PdfAttachment:
    """
    Represents a PDF attachment found in an email.
    """
    filename: str
    uid: str
    content: bytes # raw PDF bytes

def _decode_filename(raw: str | None) -> str:
    """
    Decodes a filename from email headers, handling encoded words.
    """
    if not raw:
        return "attachment.pdf"  # default name if none provided
    
    try:
        return str(make_header(decode_header(raw)))
    except Exception as e:
        print(f"Error decoding filename '{raw}': {e}")
        # Fallback to raw if decoding fails
        return raw

def _is_pdf(part: email.message.Message) -> bool:
    """
    Checks if the email part is a PDF attachment.
    """
    ctype = (part.get_content_type() or "").lower()
    name = (part.get_filename() or "").lower()
    return ctype == "application/pdf" or name.endswith(".pdf")

def _connect() -> imaplib.IMAP4_SSL:
    """
    Connects to the IMAP server using credentials from environment variables.
    """
    imap_host = os.getenv("EMAIL_HOST", "imap.gmail.com")
    imap_port = int(os.getenv("EMAIL_PORT", "993"))
    username = os.getenv("EMAIL_USERNAME")
    password = os.getenv("EMAIL_PASSWORD")

    try:
        imap_port = int(imap_port)
    except (TypeError, ValueError):
        imap_port = 993  # fallback
    
    print(f"Connecting to {imap_host}:{imap_port} with username: {username}")
    print(f"Password length: {len(password) if password else 0} characters")
    print(f"Password starts with: {password[:4] if password and len(password) >= 4 else 'N/A'}...")
    
    # Create SSL context that doesn't verify certificates (for development)
    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    
    try:
        mail = imaplib.IMAP4_SSL(imap_host, imap_port, ssl_context=context)
        print("SSL connection established successfully")
        print(f"Attempting login with username: {username}")
        mail.login(username, password)
        print("Authentication successful!")
        return mail
    except imaplib.IMAP4.error as e:
        print(f"Authentication failed: {e}")
        print("For Gmail, make sure you're using an app-specific password, not your regular password.")
        print("App-specific passwords are 16 characters long and don't contain spaces.")
        print("Common issues:")
        print("1. Using regular password instead of app-specific password")
        print("2. 2-factor authentication not enabled")
        print("3. App-specific password not generated for 'Mail' app")
        print("4. Password contains extra spaces or characters")
        raise

def fetch_unseen_pdf_attachments(max_message: int | None = None) -> List[PdfAttachment]:
    """
    Return a list of PDF attachments (bytes) from UNSEEN messages.
    Does NOT mark messages as seen and does NOT write to disk.
    """
    imap = _connect()
    attachments: List[PdfAttachment] = []
    try:
        imap.select("INBOX")
        result, data = imap.search(None, "UNSEEN")
        if result != "OK":
            print("No unseen messages found.")
            return attachments
        
        uids = [u for u in (data[0].decode().split() if data and data[0] else [])]

        if max_message is not None:
            uids = uids[:max_message]

        for uid in uids:
            result, data = imap.fetch(uid, "(RFC822)")
            if result != "OK":
                print(f"Failed to fetch message with UID {uid}.")
                continue
            
            raw = data[0][1]
            msg = email.message_from_bytes(raw)
            for part in msg.walk():
                if part.get_content_disposition() == "attachment" and _is_pdf(part):
                    filename = _decode_filename(part.get_filename())
                    content = part.get_payload(decode=True) or b""
                    if content:
                        attachments.append(PdfAttachment(filename=filename, uid=uid, content=content))
                        print(f"Found PDF attachment: {filename} (UID: {uid})")
    
    finally:
        imap.logout()
    
    return attachments

def mark_as_seen(uids: list[str]) -> None:
    """Mark the given message UIDs as \\Seen."""
    
    if not uids:
        print("No UIDs provided to mark as seen.")
        return
    
    imap = _connect()

    try:
        imap.select("INBOX")
        result, _ = imap.store(",".join(uids), "+FLAGS", "\\Seen")
        if result != "OK":
            print(f"Failed to mark messages as seen: {result}")
        else:
            print(f"Marked {len(uids)} messages as seen.")
    finally:
        imap.logout()