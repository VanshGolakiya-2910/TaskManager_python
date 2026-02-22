# python_backend/Dockerfile
# Multi-stage build keeps the final image lean.

# ── Stage 1: dependency install ───────────────────────────────────────────────
FROM python:3.12-alpine AS builder

WORKDIR /install

# Build deps needed by psycopg2-binary on Alpine
RUN apk add --no-cache gcc musl-dev libpq-dev

COPY requirements.txt .
RUN pip install --prefix=/install/pkg --no-cache-dir -r requirements.txt


# ── Stage 2: runtime image ────────────────────────────────────────────────────
FROM python:3.12-alpine

WORKDIR /app

# Runtime postgres client library
RUN apk add --no-cache libpq

# Copy installed packages from builder
COPY --from=builder /install/pkg /usr/local

# Copy application source
COPY . .

# Create uploads directory
RUN mkdir -p uploads

# Expose port (matches PORT env var default)
EXPOSE 3000

# Run as non-root
RUN adduser -D appuser && chown -R appuser /app
USER appuser

CMD ["python3", "server.py"]
