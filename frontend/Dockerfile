# frontend/Dockerfile
# Multi-stage: build Vite → serve with nginx

# ── Stage 1: build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --silent

COPY . .
# ARG lets you pass VITE_ vars at build time:
#   docker build --build-arg VITE_API_BASE_URL=https://api.example.com
ARG VITE_API_BASE_URL=http://localhost:3000/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build


# ── Stage 2: serve static files ───────────────────────────────────────────────
FROM nginx:1.27-alpine

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Custom nginx config injected by docker-compose.prod.yml
# (falls back to default if not mounted)
COPY nginx/frontend.nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
