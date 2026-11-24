# Build context: the repository root (docker build -f nginx/Dockerfile .).
#
# Until the React app exists this serves nginx/html (a placeholder page). When
# frontend/ is added, replace the COPY of nginx/html with a build stage, e.g.:
#
#   FROM node:20-alpine AS builder
#   WORKDIR /build
#   COPY frontend/package.json frontend/package-lock.json ./
#   RUN npm ci
#   COPY frontend/ ./
#   RUN npm run build
#   ...
#   COPY --from=builder /build/dist /usr/share/nginx/html
FROM nginx:1.27-alpine
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/html/ /usr/share/nginx/html/
