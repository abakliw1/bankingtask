# Banking Receipt Processor - Docker Setup

This document explains how to run the Banking Receipt Processor application using Docker.

## Prerequisites

- Docker
- Docker Compose
- Firebase service account credentials

## Quick Start

### 1. Setup Firebase Credentials

Create a `secrets` directory in the project root and place your Firebase service account JSON file:

```bash
mkdir secrets
# Copy your Firebase service account JSON to secrets/firebase-credentials.json
```

### 2. Run with Docker Compose

#### Development Mode (Recommended for testing)

```bash
# Build and start all services
docker-compose -f docker-compose.simple.yml up --build

# Or run in background
docker-compose -f docker-compose.simple.yml up -d --build
```

#### Production Mode

```bash
# Build and start production services
docker-compose -f docker-compose.prod.yml up --build
```

### 3. Access the Application

- **Frontend**: http://localhost:5173 (dev) or http://localhost (prod)
- **API Server**: http://localhost:5000
- **API Health Check**: http://localhost:5000/api/health

## Docker Compose Files

### docker-compose.simple.yml
- Development setup
- Hot reload for both frontend and backend
- No Firebase emulator
- Perfect for testing and development

### docker-compose.yml
- Full development setup
- Includes Firebase emulator
- More complex setup

### docker-compose.prod.yml
- Production-ready setup
- Nginx reverse proxy
- SSL support
- Optimized builds

## Services

### API Server (Backend)
- **Port**: 5000
- **Language**: Python 3.10
- **Framework**: Flask
- **Features**: PDF processing, user management, Firebase integration

### Frontend
- **Port**: 5173 (dev) / 80 (prod)
- **Framework**: React + Vite
- **Features**: User authentication, receipt display, PDF processing UI

### Firebase Emulator (Optional)
- **Ports**: 4000 (UI), 8080 (Firestore), 9099 (Auth)
- **Purpose**: Local Firebase development

## Environment Variables

### API Server
```bash
FLASK_ENV=development
FLASK_APP=api_server.py
GOOGLE_APPLICATION_CREDENTIALS=/app/secrets/firebase-credentials.json
```

### Frontend
```bash
VITE_API_URL=http://localhost:5000
```

## Docker Commands

### Build Services
```bash
# Build all services
docker-compose -f docker-compose.simple.yml build

# Build specific service
docker-compose -f docker-compose.simple.yml build api-server
```

### View Logs
```bash
# All services
docker-compose -f docker-compose.simple.yml logs

# Specific service
docker-compose -f docker-compose.simple.yml logs api-server
```

### Stop Services
```bash
docker-compose -f docker-compose.simple.yml down
```

### Clean Up
```bash
# Remove containers and networks
docker-compose -f docker-compose.simple.yml down

# Remove containers, networks, and volumes
docker-compose -f docker-compose.simple.yml down -v

# Remove all images
docker-compose -f docker-compose.simple.yml down --rmi all
```

## Development Workflow

1. **Start the services**:
   ```bash
   docker-compose -f docker-compose.simple.yml up --build
   ```

2. **Make code changes** - The volumes are mounted, so changes are reflected immediately

3. **View logs**:
   ```bash
   docker-compose -f docker-compose.simple.yml logs -f
   ```

4. **Restart a service**:
   ```bash
   docker-compose -f docker-compose.simple.yml restart api-server
   ```

## Troubleshooting

### Port Conflicts
If ports 5000 or 5173 are already in use:
```bash
# Check what's using the ports
lsof -i :5000
lsof -i :5173

# Kill the processes or change ports in docker-compose.yml
```

### Permission Issues
```bash
# Fix Docker permissions
sudo chown -R $USER:$USER .

# Or run with sudo (not recommended for production)
sudo docker-compose -f docker-compose.simple.yml up
```

### Firebase Connection Issues
1. Ensure Firebase credentials are in `secrets/` directory
2. Check the credentials file permissions
3. Verify the Firebase project is set up correctly

### Build Failures
```bash
# Clean build
docker-compose -f docker-compose.simple.yml down
docker system prune -f
docker-compose -f docker-compose.simple.yml up --build
```

## Production Deployment

For production deployment:

1. **Use production compose file**:
   ```bash
   docker-compose -f docker-compose.prod.yml up -d
   ```

2. **Set up SSL certificates** in `ssl/` directory

3. **Configure environment variables** for production

4. **Set up monitoring and logging**

## Security Notes

- Never commit Firebase credentials to version control
- Use environment variables for sensitive data
- Regularly update Docker images
- Use production-grade secrets management in production

## Support

For issues with Docker setup:
1. Check the logs: `docker-compose logs`
2. Verify all prerequisites are installed
3. Ensure ports are available
4. Check file permissions 