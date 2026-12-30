# The cloud image for both the service (default command) and the job (python -m v2r.job <id>).
FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt requirements-server.txt ./
RUN pip install --no-cache-dir -r requirements-server.txt

# Newest yt-dlp, in its own layer: sites change often. Cloud Build starts without a layer
# cache, so every rebuild fetches the latest (locally, use docker build --no-cache).
RUN pip install --no-cache-dir -U yt-dlp

COPY v2r/ ./v2r/

RUN useradd --system --create-home v2r
USER v2r

ENV PYTHONUNBUFFERED=1 PORT=8080
CMD ["python", "-m", "v2r.serve"]
