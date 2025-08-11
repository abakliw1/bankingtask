#!/bin/bash

echo "🚀 Banking Receipt Processor - Docker Setup"
echo "=========================================="
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker Desktop first."
    exit 1
fi

# Check if secrets directory exists
if [ ! -d "secrets" ]; then
    echo "📁 Creating secrets directory..."
    mkdir -p secrets
    echo "⚠️  Please add your Firebase service account JSON to secrets/firebase-credentials.json"
    echo "   You can get this from your Firebase Console > Project Settings > Service Accounts"
    echo ""
fi

# Check if Firebase credentials exist
if [ ! -f "secrets/firebase-credentials.json" ]; then
    echo "⚠️  Warning: Firebase credentials not found in secrets/firebase-credentials.json"
    echo "   The application may not work properly without Firebase credentials."
    echo ""
fi

echo "🔧 Building Docker images..."
docker compose -f docker-compose.simple.yml build

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Build successful! Starting services..."
    echo ""
    echo "🌐 Services will be available at:"
    echo "   Frontend: http://localhost:5173"
    echo "   API Server: http://localhost:5000"
    echo "   Health Check: http://localhost:5000/api/health"
    echo ""
    echo "Press Ctrl+C to stop the services"
    echo ""
    
    # Start the services
    docker compose -f docker-compose.simple.yml up
else
    echo "❌ Build failed. Please check the error messages above."
    exit 1
fi 