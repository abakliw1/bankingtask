# syntax=docker/dockerfile:1
FROM python:3.10-slim

WORKDIR /app

RUN apt-get update && apt-get install -y gcc && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Cloud Run will inject PORT, default to 8080 locally
ENV PYTHONUNBUFFERED=1 PORT=8080

# Not required by Cloud Run, but good documentation
EXPOSE 8080

# (Optional, mainly useful for local dev; Cloud Run doesn't use Docker HEALTHCHECK)
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD sh -c 'curl -fsS http://localhost:${PORT:-8080}/api/health || exit 1'

# Prefer a production server
CMD exec gunicorn --bind 0.0.0.0:${PORT} --workers=2 --threads=4 api_server:app