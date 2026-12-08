# Image commune des services FastAPI : docker compose passe SERVICE (dossier) et MODULE (fichier).
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/kit
WORKDIR /app
COPY shared/python/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY shared/python/campus_kit kit/campus_kit
ARG SERVICE
ARG MODULE
COPY ${SERVICE}/${MODULE}.py .
ENV MODULE=${MODULE}
RUN useradd --system --uid 10001 app
USER app
HEALTHCHECK --interval=15s --timeout=5s --start-period=180s --retries=10 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.environ['SERVER_PORT'] + '/actuator/health', timeout=2)"
CMD ["sh", "-c", "exec python $MODULE.py"]
