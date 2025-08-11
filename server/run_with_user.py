#!/usr/bin/env python3
"""
Helper script to run the main.py with user credentials.
This script demonstrates how to use the updated backend with user-specific data.
"""

import subprocess
import sys
import getpass

def main():
    print("=== Banking Receipt Processor ===")
    print("This script will process PDF receipts for a specific user.")
    print()
    
    # Get user credentials
    username = input("Enter username: ").strip()
    if not username:
        print("Username is required!")
        sys.exit(1)
    
    email = input("Enter email address: ").strip()
    if not email:
        print("Email is required!")
        sys.exit(1)
    
    password = getpass.getpass("Enter app password: ")
    if not password:
        print("Password is required!")
        sys.exit(1)
    
    print(f"\nProcessing receipts for user: {username}")
    print("=" * 50)
    
    # Run the main script with user credentials
    try:
        result = subprocess.run([
            sys.executable, "main.py",
            "--username", username,
            "--email", email,
            "--password", password
        ], cwd=".", check=True)
        
        print("\nProcessing completed successfully!")
        
    except subprocess.CalledProcessError as e:
        print(f"\nError running the script: {e}")
        sys.exit(1)
    except KeyboardInterrupt:
        print("\nProcess interrupted by user.")
        sys.exit(1)

if __name__ == "__main__":
    main() 