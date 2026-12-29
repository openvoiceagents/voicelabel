# Setup wizard. Small and dependency-free so it starts while the platform downloads.
FROM python:3.13-alpine
WORKDIR /app
COPY core/wizard/server.py core/wizard/brand_files.py core/wizard/index.html core/wizard/locked.html core/wizard/app.js core/wizard/app.css ./
COPY core/brand/schema.json ./
COPY core/runtime/next/looks/ ./looks/
COPY engines/ /app/engines/
COPY LICENSE NOTICE THIRD_PARTY_NOTICES.md /licenses/
RUN find /app/engines -path '*/hooks/*' -type f ! -name '*.md' -exec chmod 755 {} + \
 && find /app/engines -mindepth 2 -maxdepth 2 ! -name hooks -exec rm -rf {} +
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
EXPOSE 8080
CMD ["python", "-I", "/app/server.py"]
