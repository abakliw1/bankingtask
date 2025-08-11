#!/bin/bash

echo "Starting Banking Receipt Processor - Full Stack Application"
echo "=========================================================="
echo ""

# Function to cleanup background processes on exit
cleanup() {
    echo ""
    echo "Shutting down servers..."
    kill $API_PID $FRONTEND_PID 2>/dev/null
    exit 0
}

# Set up signal handlers
trap cleanup SIGINT SIGTERM

# Start the Flask API server
echo "Starting Flask API server on port 5000..."
cd server
python3 api_server.py &
API_PID=$!
cd ..

# Wait a moment for API server to start
sleep 2

# Start the React frontend
echo "Starting React frontend on port 5173..."
cd web
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✅ Servers started successfully!"
echo "🌐 Frontend: http://localhost:5173"
echo "🔌 API Server: http://localhost:5000"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

# Wait for both processes
wait $API_PID $FRONTEND_PID 