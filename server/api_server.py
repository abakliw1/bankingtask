#!/usr/bin/env python3
"""
Flask API server to connect frontend with backend PDF processing.
This server provides endpoints for the frontend to trigger PDF processing for specific users.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import subprocess
import sys
import os
import threading
import queue
import time
from datetime import datetime
import csv
import io
import re
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend communication

# Global queue for processing status
processing_queue = queue.Queue()
processing_status = {}

def process_pdf_for_user(username, email, password):
    """
    Process PDF receipts for a specific user in a separate thread.
    """
    try:
        # Set processing status
        processing_status[username] = {
            "status": "processing",
            "message": "Starting PDF processing...",
            "timestamp": datetime.now().isoformat()
        }

        env = os.environ.copy()
        env.update({
            "FIREBASE_USERNAME": username,
            "EMAIL_USERNAME": email or "",
            "EMAIL_PASSWORD": password or "",
            "EMAIL HOST": os.getenv("EMAIL_HOST", "imap.gmail.com"),
            "EMAIL_PORT": os.getenv("EMAIL_PORT", "993"),
        })
        if not env.get("GOOGLE_APPLICATION_CREDENTIALS") and os.path.exists(".secrets/receipt-displayer-firebase-adminsdk-fbsvc-5dff151e35.json"):
            env["GOOGLE_APPLICATION_CREDENTIALS"] = "secrets/receipt-displayer-firebase-adminsdk-fbsvc-5dff151e35.json"
        # Run the main.py script with user credentials
        result = subprocess.run([
            sys.executable, "main.py",
            "--username", username,
            "--email", email,
            "--password", password
        ], cwd=".", capture_output=True, text=True, timeout=300, env=env)  # 5 minute timeout
        
        if result.returncode == 0:
            processing_status[username] = {
                "status": "completed",
                "message": "PDF processing completed successfully",
                "timestamp": datetime.now().isoformat(),
                "output": result.stdout
            }
        else:
            processing_status[username] = {
                "status": "error",
                "message": f"PDF processing failed: {result.stderr}",
                "timestamp": datetime.now().isoformat(),
                "error": result.stderr
            }
            
    except subprocess.TimeoutExpired:
        processing_status[username] = {
            "status": "error",
            "message": "PDF processing timed out after 5 minutes",
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        processing_status[username] = {
            "status": "error",
            "message": f"Unexpected error: {str(e)}",
            "timestamp": datetime.now().isoformat()
        }

@app.route('/api/process-pdf', methods=['POST'])
def trigger_pdf_processing():
    """
    API endpoint to trigger PDF processing for a user.
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({"error": "No data provided"}), 400
        
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        
        if not all([username, email, password]):
            return jsonify({"error": "Missing required fields: username, email, password"}), 400
        
        # Check if already processing
        if username in processing_status and processing_status[username]["status"] == "processing":
            return jsonify({"error": "PDF processing already in progress for this user"}), 409
        
        # Start processing in a separate thread
        thread = threading.Thread(
            target=process_pdf_for_user,
            args=(username, email, password)
        )
        thread.daemon = True
        thread.start()
        
        return jsonify({
            "message": "PDF processing started",
            "username": username,
            "status": "processing"
        }), 202
        
    except Exception as e:
        return jsonify({"error": f"Server error: {str(e)}"}), 500

@app.route('/api/processing-status/<username>', methods=['GET'])
def get_processing_status(username):
    """
    API endpoint to get the processing status for a user.
    """
    try:
        if username not in processing_status:
            return jsonify({"error": "No processing found for this user"}), 404
        
        status = processing_status[username]
        
        # Clean up completed/error statuses after 1 hour
        if status["status"] in ["completed", "error"]:
            timestamp = datetime.fromisoformat(status["timestamp"])
            if (datetime.now() - timestamp).total_seconds() > 3600:  # 1 hour
                del processing_status[username]
                return jsonify({"error": "Processing status expired"}), 404
        
        return jsonify(status), 200
        
    except Exception as e:
        return jsonify({"error": f"Server error: {str(e)}"}), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """
    Health check endpoint.
    """
    return jsonify({
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "active_processes": len([s for s in processing_status.values() if s["status"] == "processing"])
    }), 200

@app.route('/api/clear-status/<username>', methods=['DELETE'])
def clear_processing_status(username):
    """
    API endpoint to clear processing status for a user.
    """
    try:
        if username in processing_status:
            del processing_status[username]
            return jsonify({"message": "Processing status cleared"}), 200
        else:
            return jsonify({"error": "No processing status found for this user"}), 404
            
    except Exception as e:
        return jsonify({"error": f"Server error: {str(e)}"}), 500

def parse_csv_transactions(csv_content, username):
    """
    Parse CSV content and extract transaction data.
    """
    try:
        # Read CSV content
        csv_reader = csv.reader(io.StringIO(csv_content))
        rows = list(csv_reader)
        
        if not rows:
            raise ValueError("CSV file is empty")
        
        # Detect headers and data rows
        headers = rows[0] if rows else []
        data_rows = rows[1:] if len(rows) > 1 else []
        
        # If no headers or all rows look like data, treat first row as data
        if not headers or all(any(cell.strip() for cell in row) for row in data_rows):
            data_rows = rows
            headers = []
        
        # Auto-detect column types
        date_col = None
        desc_col = None
        amount_col = None
        
        # Try to find date column
        for i, header in enumerate(headers):
            header_lower = header.lower()
            if any(keyword in header_lower for keyword in ['date', 'transaction date', 'posted date']):
                date_col = i
                break
        
        # Try to find description column
        for i, header in enumerate(headers):
            header_lower = header.lower()
            if any(keyword in header_lower for keyword in ['description', 'transaction', 'details', 'memo', 'payee']):
                desc_col = i
                break
        
        # Try to find amount column
        for i, header in enumerate(headers):
            header_lower = header.lower()
            if any(keyword in header_lower for keyword in ['amount', 'debit', 'credit', 'balance']):
                amount_col = i
                break
        
        # If columns not found by headers, try to detect by content
        if date_col is None or desc_col is None or amount_col is None:
            for i, row in enumerate(data_rows[:5]):  # Check first 5 rows
                for j, cell in enumerate(row):
                    if cell.strip():
                        # Check if it looks like a date
                        if date_col is None and re.match(r'\d{1,2}[/-]\d{1,2}[/-]\d{2,4}', cell):
                            date_col = j
                        # Check if it looks like an amount
                        elif amount_col is None and re.match(r'^-?\$?[\d,]+\.?\d*$', cell.replace(',', '')):
                            amount_col = j
                        # Check if it looks like a description (longer text)
                        elif desc_col is None and len(cell) > 10 and not re.match(r'^-?\$?[\d,]+\.?\d*$', cell.replace(',', '')):
                            desc_col = j
        
        # If still not found, use reasonable defaults
        if date_col is None:
            date_col = 0
        if desc_col is None:
            desc_col = 1 if len(headers) > 1 else 0
        if amount_col is None:
            amount_col = 2 if len(headers) > 2 else 1
        
        # Process transactions
        transactions = []
        for row in data_rows:
            if len(row) > max(date_col, desc_col, amount_col):
                try:
                    # Parse date
                    date_str = row[date_col].strip()
                    # Try different date formats
                    date_obj = None
                    for fmt in ['%m/%d/%Y', '%m/%d/%y', '%Y-%m-%d', '%d/%m/%Y', '%d/%m/%y']:
                        try:
                            date_obj = datetime.strptime(date_str, fmt)
                            break
                        except ValueError:
                            continue
                    
                    if date_obj is None:
                        continue  # Skip rows with invalid dates
                    
                    # Parse amount
                    amount_str = row[amount_col].strip().replace('$', '').replace(',', '')
                    try:
                        amount = float(amount_str)
                    except ValueError:
                        continue  # Skip rows with invalid amounts
                    
                    # Get description
                    description = row[desc_col].strip() if desc_col < len(row) else "Transaction"
                    
                    transactions.append({
                        'username': username,
                        'supplier': description,
                        'bill_date': date_obj.strftime('%Y-%m-%d'),
                        'amount_due': abs(amount),
                        'source': 'csv_upload',
                        'created_at': datetime.now()
                    })
                    
                except (IndexError, ValueError) as e:
                    continue  # Skip problematic rows
        
        return transactions
        
    except Exception as e:
        raise ValueError(f"Error parsing CSV: {str(e)}")

@app.route('/api/upload-csv', methods=['POST'])
def upload_csv():
    """
    API endpoint to upload and process CSV bank statements.
    """
    try:
        if 'csv_file' not in request.files:
            return jsonify({"error": "No CSV file provided"}), 400
        
        file = request.files['csv_file']
        username = request.form.get('username')
        
        if not username:
            return jsonify({"error": "Username is required"}), 400
        
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        if not file.filename.lower().endswith('.csv'):
            return jsonify({"error": "File must be a CSV"}), 400
        
        # Read CSV content
        csv_content = file.read().decode('utf-8')
        
        # Parse transactions
        transactions = parse_csv_transactions(csv_content, username)
        
        if not transactions:
            return jsonify({"error": "No valid transactions found in CSV"}), 400
        
        # Connect to database
        from firebase_client import get_db, push_receipt
        db = get_db()
        
        # Store transactions
        stored_count = 0
        for transaction in transactions:
            try:
                push_receipt(
                    db,
                    username=transaction['username'],
                    supplier=transaction['supplier'],
                    bill_date=transaction['bill_date'],
                    amount_due=transaction['amount_due'],
                    source="csv"
                )
                stored_count += 1
            except Exception as e:
                print(f"Error storing transaction: {e}")
                continue
        
        return jsonify({
            "message": f"Successfully processed {stored_count} transactions from CSV",
            "transactions_processed": stored_count,
            "total_transactions": len(transactions)
        }), 200
        
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Server error: {str(e)}"}), 500

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 8080))
    print("Starting Flask API server...")
    print("API endpoints:")
    print("  POST /api/process-pdf - Trigger PDF processing")
    print("  GET  /api/processing-status/<username> - Get processing status")
    print("  GET  /api/health - Health check")
    print("  DELETE /api/clear-status/<username> - Clear processing status")
    print()
    app.run(host='0.0.0.0', port=port, debug=True) 