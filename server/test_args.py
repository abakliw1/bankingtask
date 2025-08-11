#!/usr/bin/env python3
"""
Test script to verify argument parsing works correctly.
"""

import sys
import subprocess

def test_argument_parsing():
    """Test the argument parsing with various inputs."""
    
    print("Testing argument parsing...")
    print("=" * 40)
    
    # Test 1: Correct usage
    print("Test 1: Correct usage")
    try:
        result = subprocess.run([
            sys.executable, "main.py",
            "--username", "test_user",
            "--email", "test@example.com",
            "--password", "test_password"
        ], cwd=".", capture_output=True, text=True)
        
        if result.returncode == 0:
            print("✅ Correct usage works")
        else:
            print(f"❌ Correct usage failed: {result.stderr}")
    except Exception as e:
        print(f"❌ Exception: {e}")
    
    print()
    
    # Test 2: Missing arguments
    print("Test 2: Missing arguments")
    try:
        result = subprocess.run([
            sys.executable, "main.py",
            "--username", "test_user"
        ], cwd=".", capture_output=True, text=True)
        
        if result.returncode != 0:
            print("✅ Missing arguments correctly rejected")
        else:
            print("❌ Missing arguments should have been rejected")
    except Exception as e:
        print(f"❌ Exception: {e}")
    
    print()
    
    # Test 3: Wrong argument format (positional instead of named)
    print("Test 3: Wrong argument format")
    try:
        result = subprocess.run([
            sys.executable, "main.py",
            "test_user", "test@example.com", "test_password"
        ], cwd=".", capture_output=True, text=True)
        
        if result.returncode != 0:
            print("✅ Wrong format correctly rejected")
        else:
            print("❌ Wrong format should have been rejected")
    except Exception as e:
        print(f"❌ Exception: {e}")
    
    print()
    print("=" * 40)
    print("Test completed!")

if __name__ == "__main__":
    test_argument_parsing() 