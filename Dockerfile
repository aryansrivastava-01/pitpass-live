FROM node:20-alpine AS frontend-builder
WORKDIR /frontend
COPY pitpass-frontend/package.json pitpass-frontend/package-lock.json ./
RUN npm ci
COPY pitpass-frontend/ ./
# Ensure production build uses same-origin relative /api calls
RUN rm -f .env && npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
ENV PITPASS_STATIC_DIR=/app/dist
ENV SEED_INITIAL=1

COPY pitpass-backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r ./backend/requirements.txt

COPY pitpass-backend/ ./backend/
COPY --from=frontend-builder /frontend/dist ./dist

EXPOSE 8000
CMD ["python3", "/app/backend/server.py"]
