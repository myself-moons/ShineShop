# Multi-stage Dockerfile for ShineShop
# Stage 1: Build static frontend assets
FROM node:22-alpine AS frontend-builder
WORKDIR /build

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Production Python runtime
FROM python:3.12-slim AS runtime
WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000

# Install production dependencies
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source code
COPY backend/app ./app

# Copy built frontend assets to frontend/dist relative to app
COPY --from=frontend-builder /build/dist /frontend/dist

# Non-root user for security hardening
RUN useradd -u 1000 -m appuser && chown -R appuser:appuser /app /frontend
USER appuser

EXPOSE 8000

# Start Uvicorn on Cloud Run's dynamic $PORT
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
