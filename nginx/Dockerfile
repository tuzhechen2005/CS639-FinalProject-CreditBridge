# Build context: the repository root (docker build -f nginx/Dockerfile .).
#
# Stage 1 builds the React app in frontend/ (type check + Vite build).
# Stage 2 serves the built files with nginx, which also proxies /api to FastAPI.

FROM node:20-alpine AS builder
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder /build/dist/ /usr/share/nginx/html/
